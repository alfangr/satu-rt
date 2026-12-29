-- Cash book, reversal and bill deletion rules. Everything is rolled back.
BEGIN;

CREATE FUNCTION pg_temp.expect_error(p_sql text, p_message text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF position(p_message IN SQLERRM) > 0 THEN RETURN; END IF;
    RAISE EXCEPTION 'expected %, got %', p_message, SQLERRM;
  END;
  RAISE EXCEPTION 'expected % but the statement succeeded', p_message;
END;
$$;

CREATE FUNCTION pg_temp.expect(p_ok boolean, p_label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_ok IS NOT TRUE THEN RAISE EXCEPTION 'FAILED: %', p_label; END IF;
  RAISE NOTICE 'ok: %', p_label;
END;
$$;

INSERT INTO rts (id, name) VALUES ('00000000-0000-0000-0000-0000000000f1', 'Test RT');
INSERT INTO settings (rt_id, fee_amount, due_day) VALUES ('00000000-0000-0000-0000-0000000000f1', 100, 10);
INSERT INTO houses (rt_id, id, block, number) VALUES ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000001', 'T', '1');
INSERT INTO users (rt_id, position, id, house_id, name, phone, pin_hash, role) VALUES
  ('00000000-0000-0000-0000-0000000000f1', 'CHAIR', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 'Admin', '628000000001', 'x', 'ADMIN');
INSERT INTO bills (house_id, period, amount, due_date) VALUES
  ('00000000-0000-0000-0000-000000000001', '2026-10-01', 100, '2026-10-10'),
  ('00000000-0000-0000-0000-000000000001', '2026-12-01', 100, '2026-12-10');

\set house '''00000000-0000-0000-0000-000000000001'''
\set admin '''00000000-0000-0000-0000-00000000000a'''

SELECT add_cash_entry(:admin, 'OPENING', 'OPENING', 'Start', 1000, '2026-11-30', '2026-12-29', NULL, 'o1') AS opening \gset
SELECT pg_temp.expect_error($q$SELECT add_cash_entry('00000000-0000-0000-0000-00000000000a', 'OPENING', 'OPENING', 'Again', 1, '2026-12-01', '2026-12-29', NULL, 'o2')$q$, 'OPENING_EXISTS');
SELECT pg_temp.expect_error($q$SELECT add_cash_entry('00000000-0000-0000-0000-00000000000a', 'EXPENSE', 'OTHER', 'Later', 1, '2026-12-30', '2026-12-29', NULL, 'f')$q$, 'FUTURE_DATE');
SELECT add_cash_entry(:admin, 'EXPENSE', 'CLEANING', 'Broom', 300, '2026-12-02', '2026-12-29', NULL, 'e1') AS expense \gset
SELECT pg_temp.expect(add_cash_entry(:admin, 'EXPENSE', 'CLEANING', 'Broom', 300, '2026-12-02', '2026-12-29', NULL, 'e1') = :'expense', 'repeated expense is recorded once');

SELECT record_cash_payment(:admin, :house, '2026-12-01', '2026-12-29', 3, 300, 'c1') AS payment \gset
SELECT pg_temp.expect((cash_month('00000000-0000-0000-0000-0000000000f1', '2026-12-01') ->> 'balance')::int = 1000, 'balance is opening plus income minus expenses');
SELECT pg_temp.expect((cash_month('00000000-0000-0000-0000-0000000000f1', '2026-12-01') ->> 'startBalance')::int = 1000 AND (cash_month('00000000-0000-0000-0000-0000000000f1', '2026-12-01') ->> 'income')::int = 300
  AND (cash_month('00000000-0000-0000-0000-0000000000f1', '2026-12-01') ->> 'expense')::int = 300, 'month totals');

SELECT reverse_cash_entry(:admin, :'expense', 'Wrong amount', '2026-12-29');
SELECT pg_temp.expect((cash_month('00000000-0000-0000-0000-0000000000f1', '2026-12-01') ->> 'balance')::int = 1300 AND (cash_month('00000000-0000-0000-0000-0000000000f1', '2026-12-01') ->> 'expense')::int = 0, 'reversing an expense returns the money');
SELECT pg_temp.expect_error(format('SELECT reverse_cash_entry(%L, %L, %L, %L)', '00000000-0000-0000-0000-00000000000a', :'expense', 'x', '2026-12-29'), 'ALREADY_REVERSED');
SELECT pg_temp.expect_error(format('SELECT reverse_cash_entry(%L, (SELECT id FROM ledger_entries WHERE reversal_of = %L), %L, %L)', '00000000-0000-0000-0000-00000000000a', :'expense', 'x', '2026-12-29'), 'ALREADY_REVERSED');

SELECT reverse_cash_entry(:admin, (SELECT id FROM ledger_entries WHERE payment_id = :'payment'), 'Money returned', '2026-12-29');
SELECT pg_temp.expect((SELECT status = 'VOIDED' FROM payments WHERE id = :'payment'), 'reversed dues void the payment');
SELECT pg_temp.expect((SELECT count(*) = 2 AND bool_and(status = 'UNPAID') FROM bills WHERE house_id = :house), 'bills are unpaid again, the advance month is gone');
SELECT pg_temp.expect((SELECT voided_at IS NOT NULL FROM receipts WHERE payment_id = :'payment'), 'the receipt is void');
SELECT pg_temp.expect((cash_month('00000000-0000-0000-0000-0000000000f1', '2026-12-01') ->> 'balance')::int = 1000, 'balance after reversing the dues');
SELECT pg_temp.expect(jsonb_array_length(cash_month('00000000-0000-0000-0000-0000000000f1', '2026-12-01') -> 'entries') = 4, 'originals and reversals are all listed');

SELECT reverse_cash_entry(:admin, :'opening', 'Recounted', '2026-12-29');
SELECT add_cash_entry(:admin, 'OPENING', 'OPENING', 'Recounted', 900, '2026-11-30', '2026-12-29', NULL, 'o3');
SELECT pg_temp.expect((cash_month('00000000-0000-0000-0000-0000000000f1', '2026-12-01') ->> 'balance')::int = 900, 'a reversed opening balance can be entered again');

SELECT pg_temp.expect_error(format('SELECT admin_delete_bill(%L, (SELECT id FROM bills WHERE period = %L), %L)', '00000000-0000-0000-0000-00000000000a', '2026-12-01', '2026-12-01'), 'BILL_NOT_DELETABLE');
SELECT admin_delete_bill(:admin, (SELECT id FROM bills WHERE period = '2026-10-01'), '2026-12-01');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM bills WHERE house_id = :house), 'a past unpaid bill can be deleted');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM audit_logs WHERE action = 'DELETE' AND entity = 'bill' AND data ->> 'period' = '2026-10-01'), 'deletion is in the audit log');
UPDATE bills SET status = 'PAID' WHERE period = '2026-12-01';
SELECT pg_temp.expect_error(format('SELECT admin_delete_bill(%L, (SELECT id FROM bills WHERE period = %L), %L)', '00000000-0000-0000-0000-00000000000a', '2026-12-01', '2027-02-01'), 'BILL_NOT_DELETABLE');

ROLLBACK;
