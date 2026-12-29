-- Many RTs in one database (docs/PLAN.md section 6).
-- DO NOT run this on the live database before the matching application code is deployed:
-- the previous code stops working once it is applied. Take a backup first.
BEGIN;

-- ---------- Schema ----------
CREATE TABLE rts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE rts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON rts FROM anon, authenticated;
GRANT ALL ON rts TO service_role;

-- Compared as text below: a value added to an enum cannot be used in the same transaction.
ALTER TYPE "Role" ADD VALUE 'SUPERADMIN';
CREATE TYPE "Position" AS ENUM ('CHAIR', 'SECRETARY', 'TREASURER', 'OFFICER');

ALTER TABLE settings ADD COLUMN rt_id uuid REFERENCES rts(id);
ALTER TABLE houses ADD COLUMN rt_id uuid REFERENCES rts(id);
ALTER TABLE users ADD COLUMN rt_id uuid REFERENCES rts(id), ADD COLUMN position "Position";
ALTER TABLE payments ADD COLUMN rt_id uuid REFERENCES rts(id);
ALTER TABLE ledger_entries ADD COLUMN rt_id uuid REFERENCES rts(id);
ALTER TABLE receipts ADD COLUMN rt_id uuid REFERENCES rts(id);
ALTER TABLE receipt_counters ADD COLUMN rt_id uuid REFERENCES rts(id);
ALTER TABLE audit_logs ADD COLUMN rt_id uuid REFERENCES rts(id);

-- ---------- Existing data becomes the first RT ----------
INSERT INTO rts (name)
SELECT COALESCE((SELECT rt_name FROM settings WHERE id = 1), 'RT')
WHERE EXISTS (SELECT 1 FROM settings) OR EXISTS (SELECT 1 FROM houses) OR EXISTS (SELECT 1 FROM users);

UPDATE settings SET rt_id = (SELECT id FROM rts);
UPDATE houses SET rt_id = (SELECT id FROM rts);
UPDATE users SET rt_id = (SELECT id FROM rts), position = CASE WHEN role = 'ADMIN' THEN 'OFFICER'::"Position" END;
UPDATE payments SET rt_id = (SELECT id FROM rts);
-- Only the new column is filled. The append-only trigger is back before the transaction ends.
ALTER TABLE ledger_entries DISABLE TRIGGER ledger_append_only;
UPDATE ledger_entries SET rt_id = (SELECT id FROM rts);
ALTER TABLE ledger_entries ENABLE TRIGGER ledger_append_only;
UPDATE receipts SET rt_id = (SELECT id FROM rts);
UPDATE receipt_counters SET rt_id = (SELECT id FROM rts);
UPDATE audit_logs SET rt_id = (SELECT id FROM rts);

-- ---------- Constraints ----------
ALTER TABLE settings DROP CONSTRAINT settings_single_row;
ALTER TABLE settings DROP CONSTRAINT settings_pkey;
ALTER TABLE settings DROP COLUMN id;
ALTER TABLE settings DROP COLUMN rt_name; -- the name lives in rts
ALTER TABLE settings ADD CONSTRAINT settings_pkey PRIMARY KEY (rt_id);

ALTER TABLE houses ALTER COLUMN rt_id SET NOT NULL;
ALTER TABLE houses ADD CONSTRAINT houses_id_rt_key UNIQUE (id, rt_id);
DROP INDEX houses_block_number_key;
CREATE UNIQUE INDEX houses_block_number_key ON houses (rt_id, block, number);

-- A user, payment or cash entry can only point at a house of its own RT.
ALTER TABLE users DROP CONSTRAINT users_house_id_fkey;
ALTER TABLE users ADD CONSTRAINT users_house_id_fkey FOREIGN KEY (house_id, rt_id) REFERENCES houses (id, rt_id);
ALTER TABLE users ADD CONSTRAINT users_rt_by_role CHECK ((role::text = 'SUPERADMIN') = (rt_id IS NULL));
ALTER TABLE users ADD CONSTRAINT users_superadmin_no_house CHECK (role::text <> 'SUPERADMIN' OR house_id IS NULL);
ALTER TABLE users ADD CONSTRAINT users_position_by_role CHECK ((role::text = 'ADMIN') = (position IS NOT NULL));
CREATE UNIQUE INDEX users_one_chair_per_rt ON users (rt_id) WHERE position = 'CHAIR';
CREATE INDEX users_rt_id_idx ON users (rt_id);

ALTER TABLE payments ALTER COLUMN rt_id SET NOT NULL;
ALTER TABLE payments DROP CONSTRAINT payments_house_id_fkey;
ALTER TABLE payments ADD CONSTRAINT payments_house_id_fkey FOREIGN KEY (house_id, rt_id) REFERENCES houses (id, rt_id);
DROP INDEX payments_idempotency_key_key;
CREATE UNIQUE INDEX payments_idempotency_key_key ON payments (rt_id, idempotency_key);

ALTER TABLE ledger_entries ALTER COLUMN rt_id SET NOT NULL;
ALTER TABLE ledger_entries DROP CONSTRAINT ledger_entries_house_id_fkey;
ALTER TABLE ledger_entries ADD CONSTRAINT ledger_entries_house_id_fkey FOREIGN KEY (house_id, rt_id) REFERENCES houses (id, rt_id);
DROP INDEX ledger_entries_idempotency_key_key;
CREATE UNIQUE INDEX ledger_entries_idempotency_key_key ON ledger_entries (rt_id, idempotency_key);
CREATE INDEX ledger_entries_rt_date_idx ON ledger_entries (rt_id, date);

ALTER TABLE receipts ALTER COLUMN rt_id SET NOT NULL;
DROP INDEX receipts_number_key;
CREATE UNIQUE INDEX receipts_number_key ON receipts (rt_id, number);

ALTER TABLE receipt_counters ALTER COLUMN rt_id SET NOT NULL;
ALTER TABLE receipt_counters DROP CONSTRAINT receipt_counters_pkey;
ALTER TABLE receipt_counters ADD CONSTRAINT receipt_counters_pkey PRIMARY KEY (rt_id, period);

-- Audit entries written by the application get the actor's RT.
CREATE FUNCTION set_audit_rt() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.rt_id IS NULL THEN
    SELECT rt_id INTO NEW.rt_id FROM users WHERE id = NEW.actor_id;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER audit_logs_rt BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION set_audit_rt();

-- ---------- Who is acting ----------
-- The RT of an active admin of an active RT. Every admin write starts here.
CREATE FUNCTION admin_rt(p_actor uuid) RETURNS uuid LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE
  v_rt uuid;
BEGIN
  SELECT u.rt_id INTO v_rt FROM users u JOIN rts r ON r.id = u.rt_id
  WHERE u.id = p_actor AND u.role = 'ADMIN' AND u.is_active AND r.is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  RETURN v_rt;
END;
$$;

CREATE FUNCTION assert_superadmin(p_actor uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_actor AND role::text = 'SUPERADMIN' AND is_active) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
END;
$$;

-- ---------- Houses, residents, settings ----------
CREATE OR REPLACE FUNCTION admin_save_house(p_actor uuid, p_id uuid, p_block text, p_number text, p_is_active boolean)
RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_id uuid := p_id;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO houses (rt_id, block, number, is_active) VALUES (v_rt, p_block, p_number, p_is_active) RETURNING id INTO v_id;
  ELSE
    UPDATE houses SET block = p_block, number = p_number, is_active = p_is_active WHERE id = p_id AND rt_id = v_rt;
    IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  END IF;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, CASE WHEN p_id IS NULL THEN 'CREATE' ELSE 'UPDATE' END, 'house', v_id,
          jsonb_build_object('block', p_block, 'number', p_number, 'isActive', p_is_active));
  RETURN v_id;
END;
$$;

-- p_pin_hash is required when creating and ignored when updating. p_position is for admins only.
-- Only the chair appoints, changes or removes admins. Naming another chair hands the office over.
DROP FUNCTION admin_save_resident(uuid, uuid, uuid, text, text, "Role", boolean, text);
CREATE FUNCTION admin_save_resident(
  p_actor uuid, p_id uuid, p_house_id uuid, p_name text, p_phone text, p_role "Role", p_is_active boolean,
  p_pin_hash text, p_position "Position"
) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_id uuid := p_id;
  v_old users%ROWTYPE;
  v_position "Position";
  v_chair boolean;
BEGIN
  IF p_role::text = 'SUPERADMIN' THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  -- One change of admins at a time per RT.
  PERFORM 1 FROM rts WHERE id = v_rt FOR UPDATE;
  SELECT position IS NOT DISTINCT FROM 'CHAIR' INTO v_chair FROM users WHERE id = p_actor;

  IF p_id IS NOT NULL THEN
    SELECT * INTO v_old FROM users WHERE id = p_id AND rt_id = v_rt;
    IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM houses WHERE id = p_house_id AND rt_id = v_rt) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  -- Left out, an admin keeps the position they have.
  IF p_role = 'ADMIN' THEN v_position := COALESCE(p_position, v_old.position, 'OFFICER'); END IF;

  -- Nobody changes their own role, position or active flag.
  IF p_id = p_actor AND (p_role <> v_old.role OR v_position IS DISTINCT FROM v_old.position OR NOT p_is_active) THEN
    RAISE EXCEPTION 'SELF_CHANGE';
  END IF;
  IF NOT v_chair AND p_id IS DISTINCT FROM p_actor AND (p_role = 'ADMIN' OR v_old.role = 'ADMIN') THEN
    RAISE EXCEPTION 'NOT_CHAIR';
  END IF;

  -- An RT must not be handed to an account that cannot sign in.
  IF v_position = 'CHAIR' AND NOT p_is_active THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  IF v_position = 'CHAIR' AND p_id IS DISTINCT FROM p_actor THEN
    UPDATE users SET position = 'OFFICER' WHERE rt_id = v_rt AND position = 'CHAIR';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO users (rt_id, house_id, name, phone, role, position, is_active, pin_hash)
    VALUES (v_rt, p_house_id, p_name, p_phone, p_role, v_position, p_is_active, p_pin_hash) RETURNING id INTO v_id;
  ELSE
    UPDATE users SET name = p_name, phone = p_phone, role = p_role, position = v_position, is_active = p_is_active
    WHERE id = p_id;
  END IF;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, CASE WHEN p_id IS NULL THEN 'CREATE' ELSE 'UPDATE' END, 'user', v_id,
          jsonb_build_object('role', p_role, 'position', v_position, 'isActive', p_is_active));
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION admin_reset_pin(p_actor uuid, p_id uuid, p_pin_hash text)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_role "Role";
BEGIN
  SELECT role INTO v_role FROM users WHERE id = p_id AND rt_id = v_rt;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  -- A new PIN hands over the account, so another admin's PIN is for the chair.
  IF v_role = 'ADMIN' AND p_id <> p_actor
     AND NOT EXISTS (SELECT 1 FROM users WHERE id = p_actor AND position = 'CHAIR') THEN
    RAISE EXCEPTION 'NOT_CHAIR';
  END IF;
  UPDATE users
  SET pin_hash = p_pin_hash, must_change_pin = true, session_version = session_version + 1,
      failed_attempts = 0, locked_until = NULL
  WHERE id = p_id;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id) VALUES (p_actor, 'RESET_PIN', 'user', p_id);
END;
$$;

CREATE OR REPLACE FUNCTION admin_save_settings(
  p_actor uuid, p_rt_name text, p_fee_amount integer, p_due_day integer,
  p_bank_name text, p_bank_account text, p_bank_holder text
) RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
BEGIN
  UPDATE rts SET name = p_rt_name WHERE id = v_rt;
  INSERT INTO settings (rt_id, fee_amount, due_day, bank_name, bank_account, bank_holder)
  VALUES (v_rt, p_fee_amount, p_due_day, p_bank_name, p_bank_account, p_bank_holder)
  ON CONFLICT (rt_id) DO UPDATE SET
    fee_amount = excluded.fee_amount, due_day = excluded.due_day, bank_name = excluded.bank_name,
    bank_account = excluded.bank_account, bank_holder = excluded.bank_holder, updated_at = now();
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, 'UPDATE', 'settings', v_rt, jsonb_build_object('feeAmount', p_fee_amount, 'dueDay', p_due_day));
END;
$$;

CREATE OR REPLACE FUNCTION admin_save_qris(p_actor uuid, p_path text)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
BEGIN
  UPDATE settings SET qris_path = p_path, updated_at = now() WHERE rt_id = v_rt;
  IF NOT FOUND THEN RAISE EXCEPTION 'NO_SETTINGS'; END IF;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id) VALUES (p_actor, 'UPDATE_QRIS', 'settings', v_rt);
END;
$$;

-- ---------- Bills ----------
-- Each active RT that has settings bills its own active houses. Safe to run repeatedly.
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
  ON CONFLICT (house_id, period) DO NOTHING;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION admin_add_bill(p_actor uuid, p_house_id uuid, p_period date, p_amount integer)
RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_due_day integer;
  v_id uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM houses WHERE id = p_house_id AND rt_id = v_rt) THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  SELECT due_day INTO v_due_day FROM settings WHERE rt_id = v_rt;
  IF NOT FOUND THEN RAISE EXCEPTION 'NO_SETTINGS'; END IF;
  INSERT INTO bills (house_id, period, amount, due_date)
  VALUES (p_house_id, p_period, p_amount, p_period + (v_due_day - 1)) RETURNING id INTO v_id;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, 'CREATE', 'bill', v_id, jsonb_build_object('period', p_period, 'amount', p_amount));
  RETURN v_id;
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
  IF v_bill.status <> 'UNPAID' OR v_bill.period >= p_current THEN RAISE EXCEPTION 'BILL_NOT_DELETABLE'; END IF;

  DELETE FROM bills WHERE id = p_bill_id;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, 'DELETE', 'bill', p_bill_id,
          jsonb_build_object('houseId', v_bill.house_id, 'period', v_bill.period, 'amount', v_bill.amount));
END;
$$;

-- ---------- Payments ----------
DROP FUNCTION payable_months(uuid, date);
-- Returns nothing for a house of another RT.
CREATE FUNCTION payable_months(p_rt uuid, p_house_id uuid, p_current date)
RETURNS TABLE (period date, amount integer, bill_id uuid, due_date date)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT b.period, b.amount, b.id, b.due_date
  FROM bills b JOIN houses h ON h.id = b.house_id AND h.rt_id = p_rt
  WHERE b.house_id = p_house_id AND b.status = 'UNPAID'
  UNION ALL
  SELECT m::date, s.fee_amount, NULL::uuid, m::date + (s.due_day - 1)
  FROM settings s
  CROSS JOIN generate_series(p_current::timestamp, p_current::timestamp + interval '12 months', interval '1 month') m
  WHERE s.rt_id = p_rt
    AND EXISTS (SELECT 1 FROM houses h WHERE h.id = p_house_id AND h.rt_id = p_rt AND h.is_active)
    AND NOT EXISTS (SELECT 1 FROM bills b WHERE b.house_id = p_house_id AND b.period = m::date)
  ORDER BY 1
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
  FROM (SELECT amount FROM payable_months(v_rt, p_house_id, p_current) ORDER BY period LIMIT greatest(p_count, 0)) chosen;
  IF p_count < 1 OR v_count <> p_count THEN RAISE EXCEPTION 'NOTHING_TO_PAY'; END IF;
  IF v_total <> p_expected_total THEN RAISE EXCEPTION 'AMOUNT_CHANGED'; END IF;

  INSERT INTO payments (rt_id, house_id, method, total, proof_path, created_by, idempotency_key)
  VALUES (v_rt, p_house_id, p_method, v_total, p_proof_path, p_user_id, p_key)
  RETURNING id INTO v_id;

  FOR r IN SELECT * FROM payable_months(v_rt, p_house_id, p_current) ORDER BY period LIMIT p_count LOOP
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

CREATE OR REPLACE FUNCTION approve_payment(p_actor uuid, p_payment_id uuid, p_today date)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_house uuid;
  v_total integer;
  v_number integer;
BEGIN
  -- A second or concurrent approval matches no row here.
  UPDATE payments SET status = 'APPROVED', verified_by = p_actor, verified_at = now()
  WHERE id = p_payment_id AND rt_id = v_rt AND status = 'PENDING'
  RETURNING house_id, total INTO v_house, v_total;
  IF NOT FOUND THEN
    IF EXISTS (SELECT 1 FROM payments WHERE id = p_payment_id AND rt_id = v_rt) THEN RAISE EXCEPTION 'ALREADY_PROCESSED'; END IF;
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  UPDATE bills SET status = 'PAID'
  WHERE id IN (SELECT bill_id FROM payment_bills WHERE payment_id = p_payment_id AND active);

  INSERT INTO ledger_entries (rt_id, type, category, description, amount, date, payment_id, house_id, created_by)
  VALUES (v_rt, 'INCOME', 'DUES', 'DUES', v_total, p_today, p_payment_id, v_house, p_actor);

  INSERT INTO receipt_counters (rt_id, period, last_number) VALUES (v_rt, to_char(p_today, 'YYYY-MM'), 1)
  ON CONFLICT (rt_id, period) DO UPDATE SET last_number = receipt_counters.last_number + 1
  RETURNING last_number INTO v_number;
  INSERT INTO receipts (rt_id, number, payment_id)
  VALUES (v_rt, 'RCP-' || to_char(p_today, 'YYYYMM') || '-' || lpad(v_number::text, 4, '0'), p_payment_id);

  INSERT INTO audit_logs (actor_id, action, entity, entity_id) VALUES (p_actor, 'APPROVE', 'payment', p_payment_id);
END;
$$;

CREATE OR REPLACE FUNCTION reject_payment(p_actor uuid, p_payment_id uuid, p_reason text, p_current date)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_bills uuid[];
BEGIN
  UPDATE payments SET status = 'REJECTED', reject_reason = p_reason, verified_by = p_actor, verified_at = now()
  WHERE id = p_payment_id AND rt_id = v_rt AND status = 'PENDING';
  IF NOT FOUND THEN
    IF EXISTS (SELECT 1 FROM payments WHERE id = p_payment_id AND rt_id = v_rt) THEN RAISE EXCEPTION 'ALREADY_PROCESSED'; END IF;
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

CREATE OR REPLACE FUNCTION record_cash_payment(
  p_actor uuid, p_house_id uuid, p_current date, p_today date, p_count integer, p_expected_total integer, p_key text
) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_id uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM houses WHERE id = p_house_id AND rt_id = v_rt) THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  v_id := create_payment(p_house_id, p_actor, p_current, p_count, p_expected_total, 'CASH', NULL, p_key);
  IF EXISTS (SELECT 1 FROM payments WHERE id = v_id AND status = 'PENDING' AND method = 'CASH') THEN
    PERFORM approve_payment(p_actor, v_id, p_today);
  END IF;
  RETURN v_id;
END;
$$;

-- ---------- Cash book ----------
CREATE OR REPLACE FUNCTION add_cash_entry(
  p_actor uuid, p_type "LedgerType", p_category text, p_description text, p_amount integer,
  p_date date, p_today date, p_attachment_path text, p_key text
) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_id uuid;
BEGIN
  -- Serializes manual entries of one RT, so there is never a second opening balance.
  PERFORM pg_advisory_xact_lock(hashtext('satu_rt_cash:' || v_rt));

  SELECT id INTO v_id FROM ledger_entries WHERE rt_id = v_rt AND idempotency_key = p_key;
  IF FOUND THEN RETURN v_id; END IF;
  IF p_date > p_today THEN RAISE EXCEPTION 'FUTURE_DATE'; END IF;
  IF p_type = 'OPENING' AND EXISTS (
    SELECT 1 FROM ledger_entries o WHERE o.rt_id = v_rt AND o.type = 'OPENING' AND o.reversal_of IS NULL
      AND NOT EXISTS (SELECT 1 FROM ledger_entries r WHERE r.reversal_of = o.id)
  ) THEN
    RAISE EXCEPTION 'OPENING_EXISTS';
  END IF;

  INSERT INTO ledger_entries (rt_id, type, category, description, amount, date, attachment_path, idempotency_key, created_by)
  VALUES (v_rt, p_type, p_category, p_description, p_amount, p_date, p_attachment_path, p_key, p_actor)
  RETURNING id INTO v_id;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id) VALUES (p_actor, 'CREATE', 'ledger_entry', v_id);
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION reverse_cash_entry(p_actor uuid, p_entry_id uuid, p_reason text, p_today date)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_entry ledger_entries%ROWTYPE;
  v_current date := date_trunc('month', p_today)::date;
  v_bills uuid[];
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('satu_rt_cash:' || v_rt));

  SELECT * INTO v_entry FROM ledger_entries WHERE id = p_entry_id AND rt_id = v_rt;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_entry.reversal_of IS NOT NULL OR EXISTS (SELECT 1 FROM ledger_entries WHERE reversal_of = p_entry_id) THEN
    RAISE EXCEPTION 'ALREADY_REVERSED';
  END IF;

  INSERT INTO ledger_entries (rt_id, type, category, description, amount, date, house_id, reversal_of, reason, created_by)
  VALUES (v_rt, v_entry.type, v_entry.category, v_entry.description, -v_entry.amount, p_today, v_entry.house_id,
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

DROP FUNCTION cash_month(date);
CREATE FUNCTION cash_month(p_rt uuid, p_from date) RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  WITH signed AS (
    SELECT l.*, CASE WHEN l.type = 'EXPENSE' THEN -l.amount ELSE l.amount END AS delta
    FROM ledger_entries l WHERE l.rt_id = p_rt
  ),
  month AS (SELECT * FROM signed WHERE date >= p_from AND date < p_from + interval '1 month')
  SELECT jsonb_build_object(
    'balance', COALESCE((SELECT sum(delta) FROM signed), 0),
    'startBalance', COALESCE((SELECT sum(delta) FROM signed WHERE date < p_from), 0),
    'income', COALESCE((SELECT sum(amount) FROM month WHERE type <> 'EXPENSE'), 0),
    'expense', COALESCE((SELECT sum(amount) FROM month WHERE type = 'EXPENSE'), 0),
    'hasOpening', EXISTS (
      SELECT 1 FROM signed o WHERE o.type = 'OPENING' AND o.reversal_of IS NULL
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

-- ---------- Superadmin ----------
-- An RT always starts with its first admin. The house is optional.
CREATE FUNCTION superadmin_create_rt(
  p_actor uuid, p_rt_name text, p_name text, p_phone text, p_position "Position", p_pin_hash text,
  p_block text, p_number text
) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid;
  v_house uuid;
  v_user uuid;
BEGIN
  PERFORM assert_superadmin(p_actor);
  INSERT INTO rts (name) VALUES (p_rt_name) RETURNING id INTO v_rt;
  IF p_block IS NOT NULL AND p_number IS NOT NULL THEN
    INSERT INTO houses (rt_id, block, number) VALUES (v_rt, p_block, p_number) RETURNING id INTO v_house;
  END IF;
  INSERT INTO users (rt_id, house_id, name, phone, role, position, pin_hash)
  VALUES (v_rt, v_house, p_name, p_phone, 'ADMIN', p_position, p_pin_hash) RETURNING id INTO v_user;
  INSERT INTO audit_logs (actor_id, rt_id, action, entity, entity_id, data)
  VALUES (p_actor, v_rt, 'CREATE', 'rt', v_rt, jsonb_build_object('adminId', v_user));
  RETURN v_rt;
END;
$$;

CREATE FUNCTION superadmin_set_rt_active(p_actor uuid, p_rt uuid, p_is_active boolean)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM assert_superadmin(p_actor);
  UPDATE rts SET is_active = p_is_active WHERE id = p_rt;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  INSERT INTO audit_logs (actor_id, rt_id, action, entity, entity_id, data)
  VALUES (p_actor, p_rt, 'UPDATE', 'rt', p_rt, jsonb_build_object('isActive', p_is_active));
END;
$$;

-- For admins only: the superadmin has no business with resident accounts.
CREATE FUNCTION superadmin_set_position(p_actor uuid, p_user uuid, p_position "Position")
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid;
BEGIN
  PERFORM assert_superadmin(p_actor);
  SELECT rt_id INTO v_rt FROM users WHERE id = p_user AND role = 'ADMIN' AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  PERFORM 1 FROM rts WHERE id = v_rt FOR UPDATE;
  IF p_position = 'CHAIR' THEN
    UPDATE users SET position = 'OFFICER' WHERE rt_id = v_rt AND position = 'CHAIR' AND id <> p_user;
  END IF;
  UPDATE users SET position = p_position WHERE id = p_user;
  INSERT INTO audit_logs (actor_id, rt_id, action, entity, entity_id, data)
  VALUES (p_actor, v_rt, 'UPDATE', 'user', p_user, jsonb_build_object('position', p_position));
END;
$$;

CREATE FUNCTION superadmin_reset_pin(p_actor uuid, p_user uuid, p_pin_hash text)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid;
BEGIN
  PERFORM assert_superadmin(p_actor);
  UPDATE users
  SET pin_hash = p_pin_hash, must_change_pin = true, session_version = session_version + 1,
      failed_attempts = 0, locked_until = NULL
  WHERE id = p_user AND role = 'ADMIN'
  RETURNING rt_id INTO v_rt;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  INSERT INTO audit_logs (actor_id, rt_id, action, entity, entity_id) VALUES (p_actor, v_rt, 'RESET_PIN', 'user', p_user);
END;
$$;

-- ---------- Grants: only the secret key may call anything ----------
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

COMMIT;
