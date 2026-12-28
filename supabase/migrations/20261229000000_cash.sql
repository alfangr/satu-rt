-- Private bucket for expense attachments. The storage schema exists on Supabase only.
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('attachments', 'attachments', false, 5242880, ARRAY['image/jpeg', 'image/png', 'application/pdf'])
    ON CONFLICT (id) DO NOTHING;
  END IF;
END;
$$;

-- A repeated submit of a manual entry records nothing new.
ALTER TABLE ledger_entries ADD COLUMN idempotency_key text;
CREATE UNIQUE INDEX ledger_entries_idempotency_key_key ON ledger_entries (idempotency_key);

CREATE FUNCTION add_cash_entry(
  p_actor uuid, p_type "LedgerType", p_category text, p_description text, p_amount integer,
  p_date date, p_today date, p_attachment_path text, p_key text
) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_id uuid;
BEGIN
  -- Serializes manual entries, so there is never a second opening balance.
  PERFORM pg_advisory_xact_lock(hashtext('satu_rt_cash'));

  SELECT id INTO v_id FROM ledger_entries WHERE idempotency_key = p_key;
  IF FOUND THEN RETURN v_id; END IF;
  IF p_date > p_today THEN RAISE EXCEPTION 'FUTURE_DATE'; END IF;
  IF p_type = 'OPENING' AND EXISTS (
    SELECT 1 FROM ledger_entries o WHERE o.type = 'OPENING' AND o.reversal_of IS NULL
      AND NOT EXISTS (SELECT 1 FROM ledger_entries r WHERE r.reversal_of = o.id)
  ) THEN
    RAISE EXCEPTION 'OPENING_EXISTS';
  END IF;

  INSERT INTO ledger_entries (type, category, description, amount, date, attachment_path, idempotency_key, created_by)
  VALUES (p_type, p_category, p_description, p_amount, p_date, p_attachment_path, p_key, p_actor)
  RETURNING id INTO v_id;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id) VALUES (p_actor, 'CREATE', 'ledger_entry', v_id);
  RETURN v_id;
END;
$$;

-- Corrects an entry with a negative twin. Reversing dues income also voids the payment.
CREATE FUNCTION reverse_cash_entry(p_actor uuid, p_entry_id uuid, p_reason text, p_today date)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_entry ledger_entries%ROWTYPE;
  v_current date := date_trunc('month', p_today)::date;
  v_bills uuid[];
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('satu_rt_cash'));

  SELECT * INTO v_entry FROM ledger_entries WHERE id = p_entry_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_entry.reversal_of IS NOT NULL OR EXISTS (SELECT 1 FROM ledger_entries WHERE reversal_of = p_entry_id) THEN
    RAISE EXCEPTION 'ALREADY_REVERSED';
  END IF;

  INSERT INTO ledger_entries (type, category, description, amount, date, house_id, reversal_of, reason, created_by)
  VALUES (v_entry.type, v_entry.category, v_entry.description, -v_entry.amount, p_today, v_entry.house_id,
          p_entry_id, p_reason, p_actor);

  IF v_entry.payment_id IS NOT NULL THEN
    UPDATE payments SET status = 'VOIDED' WHERE id = v_entry.payment_id AND status = 'APPROVED';
    SELECT array_agg(bill_id) INTO v_bills FROM payment_bills WHERE payment_id = v_entry.payment_id AND active;
    UPDATE payment_bills SET active = false WHERE payment_id = v_entry.payment_id;
    DELETE FROM bills WHERE id = ANY (v_bills) AND period > v_current;
    UPDATE bills SET status = 'UNPAID' WHERE id = ANY (v_bills);
    UPDATE receipts SET voided_at = now() WHERE payment_id = v_entry.payment_id;
  END IF;

  INSERT INTO audit_logs (actor_id, action, entity, entity_id) VALUES (p_actor, 'REVERSE', 'ledger_entry', p_entry_id);
END;
$$;

-- Everything a month of the cash book shows. One JSON value, so no row limit applies.
CREATE FUNCTION cash_month(p_from date) RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  WITH signed AS (
    SELECT l.*, CASE WHEN l.type = 'EXPENSE' THEN -l.amount ELSE l.amount END AS delta FROM ledger_entries l
  ),
  month AS (SELECT * FROM signed WHERE date >= p_from AND date < p_from + interval '1 month')
  SELECT jsonb_build_object(
    'balance', COALESCE((SELECT sum(delta) FROM signed), 0),
    'startBalance', COALESCE((SELECT sum(delta) FROM signed WHERE date < p_from), 0),
    'income', COALESCE((SELECT sum(amount) FROM month WHERE type <> 'EXPENSE'), 0),
    'expense', COALESCE((SELECT sum(amount) FROM month WHERE type = 'EXPENSE'), 0),
    'hasOpening', EXISTS (
      SELECT 1 FROM ledger_entries o WHERE o.type = 'OPENING' AND o.reversal_of IS NULL
        AND NOT EXISTS (SELECT 1 FROM ledger_entries r WHERE r.reversal_of = o.id)),
    'entries', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', m.id, 'type', m.type, 'category', m.category, 'description', m.description,
        'amount', m.amount, 'date', m.date, 'reason', m.reason,
        'isReversal', m.reversal_of IS NOT NULL,
        'reversed', EXISTS (SELECT 1 FROM ledger_entries r WHERE r.reversal_of = m.id),
        'hasAttachment', m.attachment_path IS NOT NULL,
        'paymentId', COALESCE(m.payment_id, o.payment_id),
        'house', CASE WHEN h.id IS NULL THEN NULL ELSE jsonb_build_object('block', h.block, 'number', h.number) END,
        'periods', COALESCE((
          SELECT jsonb_agg(to_char(pb.period, 'YYYY-MM') ORDER BY pb.period)
          FROM payment_bills pb WHERE pb.payment_id = COALESCE(m.payment_id, o.payment_id)), '[]'::jsonb),
        'recordedBy', u.name
      ) ORDER BY m.date, m.created_at, m.id)
      FROM month m
      LEFT JOIN ledger_entries o ON o.id = m.reversal_of
      LEFT JOIN houses h ON h.id = m.house_id
      JOIN users u ON u.id = m.created_by
    ), '[]'::jsonb))
$$;

-- Fixes a wrongly entered arrear: only an unpaid bill of a past month.
CREATE FUNCTION admin_delete_bill(p_actor uuid, p_bill_id uuid, p_current date)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_bill bills%ROWTYPE;
BEGIN
  SELECT * INTO v_bill FROM bills WHERE id = p_bill_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_bill.status <> 'UNPAID' OR v_bill.period >= p_current THEN RAISE EXCEPTION 'BILL_NOT_DELETABLE'; END IF;

  DELETE FROM bills WHERE id = p_bill_id;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, 'DELETE', 'bill', p_bill_id,
          jsonb_build_object('houseId', v_bill.house_id, 'period', v_bill.period, 'amount', v_bill.amount));
END;
$$;

REVOKE EXECUTE ON FUNCTION
  add_cash_entry(uuid, "LedgerType", text, text, integer, date, date, text, text),
  reverse_cash_entry(uuid, uuid, text, date),
  cash_month(date),
  admin_delete_bill(uuid, uuid, date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  add_cash_entry(uuid, "LedgerType", text, text, integer, date, date, text, text),
  reverse_cash_entry(uuid, uuid, text, date),
  cash_month(date),
  admin_delete_bill(uuid, uuid, date)
  TO service_role;
