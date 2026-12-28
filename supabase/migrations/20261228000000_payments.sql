-- Private buckets. The storage schema exists on Supabase only.
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('proofs', 'proofs', false, 5242880, ARRAY['image/jpeg', 'image/png']),
           ('assets', 'assets', false, 5242880, ARRAY['image/jpeg', 'image/png'])
    ON CONFLICT (id) DO NOTHING;
  END IF;
END;
$$;

-- One proof file cannot back two payments.
CREATE UNIQUE INDEX payments_proof_path_key ON payments (proof_path) WHERE proof_path IS NOT NULL;

-- What a house can pay, oldest first: unpaid bills, then unbilled months up to 12 ahead.
CREATE FUNCTION payable_months(p_house_id uuid, p_current date)
RETURNS TABLE (period date, amount integer, bill_id uuid, due_date date)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT b.period, b.amount, b.id, b.due_date
  FROM bills b WHERE b.house_id = p_house_id AND b.status = 'UNPAID'
  UNION ALL
  SELECT m::date, s.fee_amount, NULL::uuid, m::date + (s.due_day - 1)
  FROM settings s
  CROSS JOIN generate_series(p_current::timestamp, p_current::timestamp + interval '12 months', interval '1 month') m
  WHERE s.id = 1
    AND EXISTS (SELECT 1 FROM houses h WHERE h.id = p_house_id AND h.is_active)
    AND NOT EXISTS (SELECT 1 FROM bills b WHERE b.house_id = p_house_id AND b.period = m::date)
  ORDER BY 1
$$;

-- Creates a pending payment for the oldest p_count payable months.
CREATE FUNCTION create_payment(
  p_house_id uuid, p_user_id uuid, p_current date, p_count integer, p_expected_total integer,
  p_method "PaymentMethod", p_proof_path text, p_key text
) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_id uuid;
  v_house uuid;
  v_count integer;
  v_total bigint;
  v_bill uuid;
  r record;
BEGIN
  -- Serializes payments of one house.
  PERFORM 1 FROM houses WHERE id = p_house_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;

  SELECT id, house_id INTO v_id, v_house FROM payments WHERE idempotency_key = p_key;
  IF FOUND THEN
    IF v_house <> p_house_id THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
    RETURN v_id;
  END IF;

  SELECT count(*), sum(amount) INTO v_count, v_total
  FROM (SELECT amount FROM payable_months(p_house_id, p_current) ORDER BY period LIMIT greatest(p_count, 0)) chosen;
  IF p_count < 1 OR v_count <> p_count THEN RAISE EXCEPTION 'NOTHING_TO_PAY'; END IF;
  IF v_total <> p_expected_total THEN RAISE EXCEPTION 'AMOUNT_CHANGED'; END IF;

  INSERT INTO payments (house_id, method, total, proof_path, created_by, idempotency_key)
  VALUES (p_house_id, p_method, v_total, p_proof_path, p_user_id, p_key)
  RETURNING id INTO v_id;

  FOR r IN SELECT * FROM payable_months(p_house_id, p_current) ORDER BY period LIMIT p_count LOOP
    IF r.bill_id IS NULL THEN
      INSERT INTO bills (house_id, period, amount, due_date, status)
      VALUES (p_house_id, r.period, r.amount, r.due_date, 'PENDING') RETURNING id INTO v_bill;
    ELSE
      v_bill := r.bill_id;
      UPDATE bills SET status = 'PENDING' WHERE id = v_bill AND status = 'UNPAID';
      IF NOT FOUND THEN RAISE EXCEPTION 'ALREADY_PROCESSED'; END IF;
    END IF;
    INSERT INTO payment_bills (payment_id, bill_id, period, amount) VALUES (v_id, v_bill, r.period, r.amount);
  END LOOP;
  RETURN v_id;
END;
$$;

-- Approval, ledger entry and receipt are one transaction.
CREATE FUNCTION approve_payment(p_actor uuid, p_payment_id uuid, p_today date)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_house uuid;
  v_total integer;
  v_number integer;
BEGIN
  -- A second or concurrent approval matches no row here.
  UPDATE payments SET status = 'APPROVED', verified_by = p_actor, verified_at = now()
  WHERE id = p_payment_id AND status = 'PENDING'
  RETURNING house_id, total INTO v_house, v_total;
  IF NOT FOUND THEN
    IF EXISTS (SELECT 1 FROM payments WHERE id = p_payment_id) THEN RAISE EXCEPTION 'ALREADY_PROCESSED'; END IF;
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  UPDATE bills SET status = 'PAID'
  WHERE id IN (SELECT bill_id FROM payment_bills WHERE payment_id = p_payment_id AND active);

  INSERT INTO ledger_entries (type, category, description, amount, date, payment_id, house_id, created_by)
  VALUES ('INCOME', 'DUES', 'DUES', v_total, p_today, p_payment_id, v_house, p_actor);

  INSERT INTO receipt_counters (period, last_number) VALUES (to_char(p_today, 'YYYY-MM'), 1)
  ON CONFLICT (period) DO UPDATE SET last_number = receipt_counters.last_number + 1
  RETURNING last_number INTO v_number;
  INSERT INTO receipts (number, payment_id)
  VALUES ('RCP-' || to_char(p_today, 'YYYYMM') || '-' || lpad(v_number::text, 4, '0'), p_payment_id);

  INSERT INTO audit_logs (actor_id, action, entity, entity_id) VALUES (p_actor, 'APPROVE', 'payment', p_payment_id);
END;
$$;

CREATE FUNCTION reject_payment(p_actor uuid, p_payment_id uuid, p_reason text, p_current date)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_bills uuid[];
BEGIN
  UPDATE payments SET status = 'REJECTED', reject_reason = p_reason, verified_by = p_actor, verified_at = now()
  WHERE id = p_payment_id AND status = 'PENDING';
  IF NOT FOUND THEN
    IF EXISTS (SELECT 1 FROM payments WHERE id = p_payment_id) THEN RAISE EXCEPTION 'ALREADY_PROCESSED'; END IF;
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  SELECT array_agg(bill_id) INTO v_bills FROM payment_bills WHERE payment_id = p_payment_id AND active;
  UPDATE payment_bills SET active = false WHERE payment_id = p_payment_id;
  -- Months billed only because they were paid in advance go away. History stays in payment_bills.
  DELETE FROM bills WHERE id = ANY (v_bills) AND period > p_current;
  UPDATE bills SET status = 'UNPAID' WHERE id = ANY (v_bills);

  INSERT INTO audit_logs (actor_id, action, entity, entity_id) VALUES (p_actor, 'REJECT', 'payment', p_payment_id);
END;
$$;

-- Cash handed to an admin is approved at once.
CREATE FUNCTION record_cash_payment(
  p_actor uuid, p_house_id uuid, p_current date, p_today date, p_count integer, p_expected_total integer, p_key text
) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_id uuid;
BEGIN
  v_id := create_payment(p_house_id, p_actor, p_current, p_count, p_expected_total, 'CASH', NULL, p_key);
  IF EXISTS (SELECT 1 FROM payments WHERE id = v_id AND status = 'PENDING' AND method = 'CASH') THEN
    PERFORM approve_payment(p_actor, v_id, p_today);
  END IF;
  RETURN v_id;
END;
$$;

CREATE FUNCTION admin_save_qris(p_actor uuid, p_path text)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  UPDATE settings SET qris_path = p_path, updated_at = now() WHERE id = 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'NO_SETTINGS'; END IF;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id) VALUES (p_actor, 'UPDATE_QRIS', 'settings', '1');
END;
$$;

REVOKE EXECUTE ON FUNCTION
  payable_months(uuid, date),
  create_payment(uuid, uuid, date, integer, integer, "PaymentMethod", text, text),
  approve_payment(uuid, uuid, date),
  reject_payment(uuid, uuid, text, date),
  record_cash_payment(uuid, uuid, date, date, integer, integer, text),
  admin_save_qris(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  payable_months(uuid, date),
  create_payment(uuid, uuid, date, integer, integer, "PaymentMethod", text, text),
  approve_payment(uuid, uuid, date),
  reject_payment(uuid, uuid, text, date),
  record_cash_payment(uuid, uuid, date, date, integer, integer, text),
  admin_save_qris(uuid, text)
  TO service_role;
