-- Extra dues, for example when the monthly fee goes up after the month was already billed,
-- and adding one bill to many houses at once.
BEGIN;

CREATE TYPE "BillKind" AS ENUM ('DUES', 'EXTRA');
ALTER TABLE bills ADD COLUMN kind "BillKind" NOT NULL DEFAULT 'DUES';
ALTER TABLE payment_bills ADD COLUMN kind "BillKind" NOT NULL DEFAULT 'DUES';

-- One bill of each kind per house per month.
DROP INDEX bills_house_id_period_key;
CREATE UNIQUE INDEX bills_house_id_period_kind_key ON bills (house_id, period, kind);

CREATE OR REPLACE FUNCTION generate_bills(p_period date) RETURNS integer
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_count integer;
BEGIN
  INSERT INTO bills (house_id, period, amount, due_date)
  SELECT h.id, p_period, s.fee_amount, p_period + (s.due_day - 1)
  FROM houses h
  JOIN rts r ON r.id = h.rt_id AND r.is_active
  JOIN settings s ON s.rt_id = h.rt_id
  WHERE h.is_active
  ON CONFLICT (house_id, period, kind) DO NOTHING;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Houses that already have this kind of bill for the month are skipped. Returns how many were added.
CREATE FUNCTION admin_add_bills(p_actor uuid, p_house_ids uuid[], p_period date, p_amount integer, p_kind "BillKind")
RETURNS integer LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_today date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_due_day integer;
  v_due date;
  v_count integer;
BEGIN
  IF EXISTS (SELECT 1 FROM unnest(p_house_ids) AS chosen(id)
             WHERE NOT EXISTS (SELECT 1 FROM houses h WHERE h.id = chosen.id AND h.rt_id = v_rt)) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  SELECT due_day INTO v_due_day FROM settings WHERE rt_id = v_rt;
  IF NOT FOUND THEN RAISE EXCEPTION 'NO_SETTINGS'; END IF;
  v_due := p_period + (v_due_day - 1);
  -- An extra charge announced after the due day is due on the next due day, not late from the start.
  IF p_kind = 'EXTRA' AND v_due < v_today THEN
    v_due := date_trunc('month', v_today)::date + (v_due_day - 1);
    IF v_due < v_today THEN v_due := (v_due + interval '1 month')::date; END IF;
  END IF;

  WITH added AS (
    INSERT INTO bills (house_id, period, amount, due_date, kind)
    SELECT h.id, p_period, p_amount, v_due, p_kind FROM houses h WHERE h.id = ANY (p_house_ids)
    ON CONFLICT (house_id, period, kind) DO NOTHING
    RETURNING id
  ), logged AS (
    INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
    SELECT p_actor, 'CREATE', 'bill', id, jsonb_build_object('period', p_period, 'amount', p_amount, 'kind', p_kind)
    FROM added
  )
  SELECT count(*) INTO v_count FROM added;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION admin_delete_bill(p_actor uuid, p_bill_id uuid, p_current date)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_bill bills%ROWTYPE;
BEGIN
  SELECT b.* INTO v_bill FROM bills b JOIN houses h ON h.id = b.house_id
  WHERE b.id = p_bill_id AND h.rt_id = v_rt FOR UPDATE OF b;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  -- The dues of the running month stay. An extra charge entered by mistake can go at any time.
  IF v_bill.status <> 'UNPAID' OR (v_bill.kind = 'DUES' AND v_bill.period >= p_current) THEN RAISE EXCEPTION 'BILL_NOT_DELETABLE'; END IF;

  DELETE FROM bills WHERE id = p_bill_id;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, 'DELETE', 'bill', p_bill_id,
          jsonb_build_object('houseId', v_bill.house_id, 'period', v_bill.period, 'amount', v_bill.amount));
END;
$$;

DROP FUNCTION payable_months(uuid, uuid, date);
-- Returns nothing for a house of another RT. Paid oldest first, dues before extra in one month.
CREATE FUNCTION payable_months(p_rt uuid, p_house_id uuid, p_current date)
RETURNS TABLE (period date, amount integer, bill_id uuid, due_date date, kind "BillKind")
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT b.period, b.amount, b.id, b.due_date, b.kind
  FROM bills b JOIN houses h ON h.id = b.house_id AND h.rt_id = p_rt
  WHERE b.house_id = p_house_id AND b.status = 'UNPAID'
  UNION ALL
  SELECT m::date, s.fee_amount, NULL::uuid, m::date + (s.due_day - 1), 'DUES'::"BillKind"
  FROM settings s
  CROSS JOIN generate_series(p_current::timestamp, p_current::timestamp + interval '12 months', interval '1 month') m
  WHERE s.rt_id = p_rt
    AND EXISTS (SELECT 1 FROM houses h WHERE h.id = p_house_id AND h.rt_id = p_rt AND h.is_active)
    AND NOT EXISTS (SELECT 1 FROM bills b WHERE b.house_id = p_house_id AND b.period = m::date AND b.kind = 'DUES')
  ORDER BY 1, 5
$$;

CREATE OR REPLACE FUNCTION create_payment(
  p_house_id uuid, p_user_id uuid, p_current date, p_count integer, p_expected_total integer,
  p_method "PaymentMethod", p_proof_path text, p_key text
) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid;
  v_id uuid;
  v_house uuid;
  v_count integer;
  v_total bigint;
  v_bill uuid;
  r record;
BEGIN
  -- The payer is a resident of this house or an admin of its RT. Locking the house serializes its payments.
  SELECT h.rt_id INTO v_rt
  FROM houses h
  JOIN rts t ON t.id = h.rt_id AND t.is_active
  JOIN users u ON u.id = p_user_id AND u.rt_id = h.rt_id AND u.is_active AND (u.role = 'ADMIN' OR u.house_id = h.id)
  WHERE h.id = p_house_id
  FOR UPDATE OF h;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;

  SELECT id, house_id INTO v_id, v_house FROM payments WHERE rt_id = v_rt AND idempotency_key = p_key;
  IF FOUND THEN
    IF v_house <> p_house_id THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
    RETURN v_id;
  END IF;

  SELECT count(*), sum(amount) INTO v_count, v_total
  FROM (SELECT amount FROM payable_months(v_rt, p_house_id, p_current) ORDER BY period, kind LIMIT greatest(p_count, 0)) chosen;
  IF p_count < 1 OR v_count <> p_count THEN RAISE EXCEPTION 'NOTHING_TO_PAY'; END IF;
  IF v_total <> p_expected_total THEN RAISE EXCEPTION 'AMOUNT_CHANGED'; END IF;

  INSERT INTO payments (rt_id, house_id, method, total, proof_path, created_by, idempotency_key)
  VALUES (v_rt, p_house_id, p_method, v_total, p_proof_path, p_user_id, p_key)
  RETURNING id INTO v_id;

  FOR r IN SELECT * FROM payable_months(v_rt, p_house_id, p_current) ORDER BY period, kind LIMIT p_count LOOP
    IF r.bill_id IS NULL THEN
      INSERT INTO bills (house_id, period, amount, due_date, status)
      VALUES (p_house_id, r.period, r.amount, r.due_date, 'PENDING') RETURNING id INTO v_bill;
    ELSE
      v_bill := r.bill_id;
      UPDATE bills SET status = 'PENDING' WHERE id = v_bill AND status = 'UNPAID';
      IF NOT FOUND THEN RAISE EXCEPTION 'ALREADY_PROCESSED'; END IF;
    END IF;
    INSERT INTO payment_bills (payment_id, bill_id, period, amount, kind)
    VALUES (v_id, v_bill, r.period, r.amount, r.kind);
  END LOOP;
  RETURN v_id;
END;
$$;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

COMMIT;
