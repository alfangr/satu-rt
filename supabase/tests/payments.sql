-- Payment and cash rules. Run with `npm run test:db`. Everything is rolled back.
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
INSERT INTO houses (rt_id, id, block, number) VALUES
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000001', 'T', '1'), ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000002', 'T', '2');
INSERT INTO users (rt_id, position, id, house_id, name, phone, pin_hash, role) VALUES
  ('00000000-0000-0000-0000-0000000000f1', 'CHAIR', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 'Admin', '628000000001', 'x', 'ADMIN');
INSERT INTO bills (house_id, period, amount, due_date) VALUES
  ('00000000-0000-0000-0000-000000000001', '2026-11-01', 90, '2026-11-10'),
  ('00000000-0000-0000-0000-000000000001', '2026-12-01', 100, '2026-12-10');

\set house '''00000000-0000-0000-0000-000000000001'''
\set admin '''00000000-0000-0000-0000-00000000000a'''

SELECT pg_temp.expect(
  (SELECT count(*) = 14 AND min(period) = '2026-11-01' AND max(period) = '2027-12-01' FROM payable_months('00000000-0000-0000-0000-0000000000f1', :house, '2026-12-01')),
  'payable months are arrears first, then up to 12 months ahead');
SELECT pg_temp.expect_error($q$SELECT create_payment('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '2026-12-01', 2, 999, 'QRIS', 'a', 'k0')$q$, 'AMOUNT_CHANGED');
SELECT pg_temp.expect_error($q$SELECT create_payment('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '2026-12-01', 15, 1500, 'QRIS', 'a', 'k0')$q$, 'NOTHING_TO_PAY');

-- Two arrears plus one month in advance.
SELECT create_payment(:house, :admin, '2026-12-01', 3, 290, 'QRIS', 'proof-1', 'k1') AS p1 \gset
SELECT pg_temp.expect(create_payment(:house, :admin, '2026-12-01', 3, 290, 'QRIS', 'proof-1', 'k1') = :'p1', 'same key returns the same payment');
SELECT pg_temp.expect((SELECT count(*) = 3 AND bool_and(status = 'PENDING') FROM bills WHERE house_id = :house), 'bills are pending, advance month is billed');
SELECT pg_temp.expect_error($q$SELECT create_payment('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '2026-12-01', 1, 100, 'QRIS', 'b', 'k1')$q$, 'NOT_FOUND');
SELECT pg_temp.expect_error(format($q$INSERT INTO payment_bills (payment_id, bill_id, period, amount) SELECT %L, id, period, amount FROM bills WHERE period = '2026-11-01'$q$, :'p1'), 'payment_bills_one_active_per_bill');

SELECT reject_payment(:admin, :'p1', 'Unreadable', '2026-12-01');
SELECT pg_temp.expect((SELECT count(*) = 2 AND bool_and(status = 'UNPAID') FROM bills WHERE house_id = :house), 'rejection restores arrears and drops the advance month');
SELECT pg_temp.expect((SELECT count(*) = 3 AND NOT bool_or(active) FROM payment_bills WHERE payment_id = :'p1'), 'history of the rejected payment stays');
SELECT pg_temp.expect((SELECT count(*) = 0 FROM ledger_entries), 'rejection adds no cash');

SELECT create_payment(:house, :admin, '2026-12-01', 1, 90, 'TRANSFER', 'proof-2', 'k2') AS p2 \gset
SELECT approve_payment(:admin, :'p2', '2026-12-28');
SELECT pg_temp.expect_error(format('SELECT approve_payment(%L, %L, %L)', '00000000-0000-0000-0000-00000000000a', :'p2', '2026-12-28'), 'ALREADY_PROCESSED');
SELECT pg_temp.expect_error(format('SELECT reject_payment(%L, %L, %L, %L)', '00000000-0000-0000-0000-00000000000a', :'p2', 'x', '2026-12-01'), 'ALREADY_PROCESSED');
SELECT pg_temp.expect((SELECT count(*) = 1 AND sum(amount) = 90 FROM ledger_entries), 'approval adds exactly one cash entry');
SELECT pg_temp.expect((SELECT number = 'RCP-202612-0001' FROM receipts WHERE payment_id = :'p2'), 'receipt is issued with a unique number');
SELECT pg_temp.expect((SELECT status = 'PAID' FROM bills WHERE house_id = :house AND period = '2026-11-01'), 'approved bill is paid');

SELECT record_cash_payment(:admin, :house, '2026-12-01', '2026-12-28', 1, 100, 'k3');
SELECT record_cash_payment(:admin, :house, '2026-12-01', '2026-12-28', 1, 100, 'k3');
SELECT pg_temp.expect((SELECT count(*) = 2 AND sum(amount) = 190 FROM ledger_entries), 'repeated cash submit records once');
SELECT pg_temp.expect((SELECT number = 'RCP-202612-0002' FROM receipts ORDER BY number DESC LIMIT 1), 'receipt numbers increase');
SELECT pg_temp.expect_error('UPDATE ledger_entries SET amount = 1', 'cannot be updated or deleted');
SELECT pg_temp.expect_error('DELETE FROM ledger_entries', 'cannot be updated or deleted');

ROLLBACK;
