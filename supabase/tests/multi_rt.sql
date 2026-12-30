-- Two RTs in one database: neither can see or change the other. Everything is rolled back.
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

INSERT INTO users (id, name, phone, pin_hash, role) VALUES ('00000000-0000-0000-0000-00000000005a', 'Owner', '628000000100', 'x', 'SUPERADMIN');

SELECT superadmin_create_rt('00000000-0000-0000-0000-00000000005a', 'RT A', 'Chair A', '628000000101', 'CHAIR', 'x', 'A', '1') AS rt_a \gset
SELECT superadmin_create_rt('00000000-0000-0000-0000-00000000005a', 'RT B', 'Chair B', '628000000201', 'CHAIR', 'x', 'A', '1') AS rt_b \gset
SELECT id AS chair_a, house_id AS house_a FROM users WHERE phone = '628000000101' \gset
SELECT id AS chair_b, house_id AS house_b FROM users WHERE phone = '628000000201' \gset
SELECT pg_temp.expect((SELECT count(*) = 2 FROM houses WHERE block = 'A' AND number = '1'), 'both RTs can have a house A-1');

CREATE TEMP TABLE ids AS SELECT :'chair_a'::uuid AS chair_a, :'house_a'::uuid AS house_a, :'chair_b'::uuid AS chair_b,
  :'house_b'::uuid AS house_b, :'rt_a'::uuid AS rt_a, :'rt_b'::uuid AS rt_b, '00000000-0000-0000-0000-00000000005a'::uuid AS owner;
-- Runs a statement with the ids filled in: {chair_b} and so on.
CREATE FUNCTION pg_temp.denied(p_sql text, p_message text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE k text; v text; s text := p_sql;
BEGIN
  FOR k, v IN SELECT key, value FROM ids, jsonb_each_text(to_jsonb(ids)) LOOP
    s := replace(s, '{' || k || '}', quote_literal(v));
  END LOOP;
  PERFORM pg_temp.expect_error(s, p_message);
  RAISE NOTICE 'ok: refused %', p_message;
END;
$$;

SELECT admin_save_settings(:'chair_a', 'RT A', 100, 10, NULL, NULL, NULL);
SELECT admin_save_settings(:'chair_b', 'RT B', 250, 5, NULL, NULL, NULL);
SELECT pg_temp.expect(generate_bills('2026-12-01') = 2, 'each RT gets its own bills');
SELECT pg_temp.expect((SELECT amount = 250 AND due_date = '2026-12-05' FROM bills WHERE house_id = :'house_b'), 'with its own fee and due day');

SELECT record_cash_payment(:'chair_a', :'house_a', '2026-12-01', '2026-12-29', 1, 100, 'same-key') AS pay_a \gset
SELECT record_cash_payment(:'chair_b', :'house_b', '2026-12-01', '2026-12-29', 1, 250, 'same-key') AS pay_b \gset
SELECT pg_temp.expect(:'pay_a' <> :'pay_b', 'the same submit key in two RTs is two payments');
SELECT pg_temp.expect((SELECT count(*) = 2 AND count(DISTINCT rt_id) = 2 FROM receipts WHERE number = 'RCP-202612-0001'), 'each RT numbers its own receipts');

SELECT add_cash_entry(:'chair_a', 'OPENING', 'OPENING', 'A', 1000, '2026-12-01', '2026-12-29', NULL, 'o') AS open_a \gset
SELECT add_cash_entry(:'chair_b', 'OPENING', 'OPENING', 'B', 5000, '2026-12-01', '2026-12-29', NULL, 'o') AS open_b \gset
SELECT pg_temp.expect((cash_month(:'rt_a', '2026-12-01') ->> 'balance')::int = 1100
  AND (cash_month(:'rt_b', '2026-12-01') ->> 'balance')::int = 5250, 'cash books are separate');
SELECT pg_temp.expect(jsonb_array_length(cash_month(:'rt_a', '2026-12-01') -> 'entries') = 2, 'only own entries are listed');
SELECT pg_temp.expect((SELECT count(*) = 0 FROM payable_months(:'rt_a', :'house_b', '2026-12-01')), 'nothing payable through another RT');

-- A pending payment and an arrear of RT B, then everything an admin of RT A could try on them.
SELECT create_payment(:'house_b', :'chair_b', '2026-12-01', 1, 250, 'QRIS', 'proof-b', 'p') AS pending_b \gset
SELECT admin_add_bill(:'chair_b', :'house_b', '2026-01-01', 1) AS arrear_b \gset
ALTER TABLE ids ADD pending_b uuid, ADD arrear_b uuid, ADD open_b uuid;
UPDATE ids SET pending_b = :'pending_b', arrear_b = :'arrear_b', open_b = :'open_b';

SELECT pg_temp.denied('SELECT approve_payment({chair_a}, {pending_b}, ''2026-12-29'')', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT reject_payment({chair_a}, {pending_b}, ''x'', ''2026-12-01'')', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT record_cash_payment({chair_a}, {house_b}, ''2026-12-01'', ''2026-12-29'', 1, 250, ''k'')', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT create_payment({house_b}, {chair_a}, ''2026-12-01'', 1, 250, ''QRIS'', ''z'', ''k'')', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT admin_add_bill({chair_a}, {house_b}, ''2026-02-01'', 1)', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT admin_delete_bill({chair_a}, {arrear_b}, ''2026-12-01'')', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT reverse_cash_entry({chair_a}, {open_b}, ''x'', ''2026-12-29'')', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT admin_save_house({chair_a}, {house_b}, ''Z'', ''9'', false)', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT admin_save_resident({chair_a}, NULL, {house_b}, ''X'', ''628000000999'', ''RESIDENT'', true, ''x'', NULL)', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT admin_save_resident({chair_a}, {chair_b}, NULL, ''X'', ''628000000999'', ''RESIDENT'', false, NULL, NULL)', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT admin_reset_pin({chair_a}, {chair_b}, ''y'')', 'NOT_FOUND');
-- Even code that skips the functions cannot mix two RTs.
SELECT pg_temp.denied('UPDATE users SET house_id = {house_b} WHERE id = {chair_a}', 'users_house_id_fkey');
SELECT pg_temp.denied('INSERT INTO ledger_entries (rt_id, house_id, type, category, description, amount, date, created_by) VALUES ({rt_a}, {house_b}, ''INCOME'', ''OTHER'', ''x'', 1, ''2026-12-01'', {chair_a})', 'ledger_entries_house_id_fkey');

-- ---------- Who may manage admins ----------
SELECT admin_save_resident(:'chair_a', NULL, :'house_a', 'Officer A', '628000000102', 'ADMIN', true, 'x', 'TREASURER') AS officer_a \gset
SELECT admin_save_resident(:'chair_a', NULL, :'house_a', 'Resident A', '628000000103', 'RESIDENT', true, 'x', 'CHAIR') AS resident_a \gset
SELECT pg_temp.expect((SELECT position IS NULL FROM users WHERE id = :'resident_a'), 'residents never get a position');
ALTER TABLE ids ADD officer_a uuid, ADD resident_a uuid;
UPDATE ids SET officer_a = :'officer_a', resident_a = :'resident_a';

SELECT pg_temp.denied('SELECT admin_save_resident({officer_a}, {resident_a}, NULL, ''R'', ''628000000103'', ''ADMIN'', true, NULL, ''OFFICER'')', 'NOT_CHAIR');
SELECT pg_temp.denied('SELECT admin_save_resident({officer_a}, {chair_a}, NULL, ''C'', ''628000000101'', ''RESIDENT'', true, NULL, NULL)', 'NOT_CHAIR');
SELECT pg_temp.denied('SELECT admin_reset_pin({officer_a}, {chair_a}, ''y'')', 'NOT_CHAIR');
SELECT pg_temp.denied('SELECT admin_save_resident({officer_a}, {officer_a}, NULL, ''O'', ''628000000102'', ''ADMIN'', true, NULL, ''CHAIR'')', 'SELF_CHANGE');
SELECT pg_temp.denied('SELECT admin_save_resident({chair_a}, {chair_a}, NULL, ''C'', ''628000000101'', ''ADMIN'', false, NULL, ''CHAIR'')', 'SELF_CHANGE');
SELECT pg_temp.denied('SELECT admin_save_resident({resident_a}, NULL, {house_a}, ''X'', ''628000000999'', ''RESIDENT'', true, ''x'', NULL)', 'FORBIDDEN');
SELECT pg_temp.denied('SELECT admin_save_resident({chair_a}, NULL, {house_a}, ''X'', ''628000000999'', ''SUPERADMIN'', true, ''x'', NULL)', 'FORBIDDEN');
SELECT admin_save_resident(:'officer_a', :'resident_a', NULL, 'Renamed', '628000000103', 'RESIDENT', true, NULL, NULL);
SELECT admin_save_resident(:'officer_a', :'officer_a', NULL, 'Officer renamed', '628000000102', 'ADMIN', true, NULL, 'TREASURER');

SELECT admin_save_resident(:'chair_a', :'officer_a', NULL, 'Officer A', '628000000102', 'ADMIN', true, NULL, 'CHAIR');
SELECT pg_temp.expect((SELECT position = 'OFFICER' FROM users WHERE id = :'chair_a')
  AND (SELECT position = 'CHAIR' FROM users WHERE id = :'officer_a'), 'naming a new chair hands the office over');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM users WHERE rt_id = :'rt_b' AND position = 'CHAIR'), 'the other RT keeps its chair');

SELECT admin_save_resident(:'officer_a', :'officer_a', NULL, 'Chair by another name', '628000000102', 'ADMIN', true, NULL, NULL);
SELECT pg_temp.expect((SELECT position = 'CHAIR' FROM users WHERE id = :'officer_a'), 'saving without a position keeps it');

-- ---------- An admin's own house ----------
SELECT admin_set_own_house(:'chair_a', NULL);
SELECT pg_temp.expect((SELECT house_id IS NULL FROM users WHERE id = :'chair_a'), 'an admin can unlink their house');
SELECT admin_set_own_house(:'chair_a', :'house_a');
SELECT pg_temp.expect((SELECT house_id = :'house_a' FROM users WHERE id = :'chair_a'), 'an admin can link a house');
SELECT pg_temp.denied('SELECT admin_set_own_house({chair_a}, {house_b})', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT admin_set_own_house({resident_a}, {house_a})', 'FORBIDDEN');

-- ---------- Superadmin ----------
SELECT pg_temp.denied('SELECT superadmin_create_rt({chair_a}, ''RT C'', ''X'', ''628000000999'', ''CHAIR'', ''x'', NULL, NULL)', 'FORBIDDEN');
SELECT pg_temp.denied('SELECT superadmin_reset_pin({chair_a}, {chair_b}, ''y'')', 'FORBIDDEN');
SELECT pg_temp.denied('SELECT superadmin_reset_pin({owner}, {resident_a}, ''y'')', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT approve_payment({owner}, {pending_b}, ''2026-12-29'')', 'FORBIDDEN');
SELECT superadmin_set_position('00000000-0000-0000-0000-00000000005a', :'chair_a', 'CHAIR');
SELECT pg_temp.expect((SELECT position = 'OFFICER' FROM users WHERE id = :'officer_a'), 'the superadmin can name the chair');

-- ---------- Several houses at once, and extra dues ----------
SELECT pg_temp.denied('SELECT admin_add_bills({chair_a}, ARRAY[{house_a}, {house_b}]::uuid[], ''2026-03-01'', 1, ''DUES'')', 'NOT_FOUND');
SELECT pg_temp.expect((SELECT count(*) = 0 FROM bills WHERE house_id = :'house_a' AND period = '2026-03-01'), 'one foreign house adds nothing');
SELECT pg_temp.denied('SELECT admin_add_bills({resident_a}, ARRAY[{house_a}]::uuid[], ''2026-03-01'', 1, ''DUES'')', 'FORBIDDEN');
SELECT pg_temp.expect(admin_add_bills(:'chair_a', ARRAY[:'house_a']::uuid[], '2026-03-01', 60000, 'DUES') = 1, 'dues are added');
SELECT pg_temp.expect(admin_add_bills(:'chair_a', ARRAY[:'house_a']::uuid[], '2026-03-01', 20000, 'EXTRA') = 1, 'extra dues share the month');
SELECT pg_temp.expect(admin_add_bills(:'chair_a', ARRAY[:'house_a']::uuid[], '2026-03-01', 20000, 'EXTRA') = 0, 'a house is charged once');
SELECT pg_temp.denied('SELECT admin_add_bills_for_months({chair_a}, ARRAY[{house_b}]::uuid[], ARRAY[''2026-04-01'']::date[], 1, ''DUES'')', 'NOT_FOUND');
SELECT pg_temp.denied('SELECT admin_add_bills_for_months({resident_a}, ARRAY[{house_a}]::uuid[], ARRAY[''2026-04-01'']::date[], 1, ''DUES'')', 'FORBIDDEN');
SELECT pg_temp.expect(admin_add_bills_for_months(:'chair_a', ARRAY[:'house_a']::uuid[], '{2026-03-01,2026-04-01,2026-05-01}', 60000, 'DUES') = 2, 'only the missing months are added');
SELECT pg_temp.expect(
  (SELECT due_date >= (now() AT TIME ZONE 'Asia/Jakarta')::date FROM bills
   WHERE house_id = :'house_a' AND period = '2026-03-01' AND kind = 'EXTRA'), 'an extra charge is not late from the start');
SELECT pg_temp.expect(
  (SELECT array_agg(kind::text ORDER BY n) = ARRAY['DUES', 'EXTRA']
   FROM payable_months((SELECT rt_id FROM houses WHERE id = :'house_a'), :'house_a', '2026-12-01') WITH ORDINALITY AS m(period, amount, bill_id, due_date, kind, n)
   WHERE period = '2026-03-01'), 'dues are paid before the extra charge');
SELECT admin_delete_bill(:'chair_a', (SELECT id FROM bills WHERE house_id = :'house_a' AND period = '2026-03-01' AND kind = 'EXTRA'), '2026-03-01');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM bills WHERE house_id = :'house_a' AND period = '2026-03-01'), 'an extra charge can be deleted in its own month');

SELECT superadmin_set_rt_active('00000000-0000-0000-0000-00000000005a', :'rt_b', false);
SELECT pg_temp.denied('SELECT approve_payment({chair_b}, {pending_b}, ''2026-12-29'')', 'FORBIDDEN');
SELECT pg_temp.expect(generate_bills('2027-01-01') = 1, 'a switched off RT is not billed');

-- ---------- Import ----------
SELECT pg_temp.expect(admin_import_residents(:'chair_a', '[
  {"block": "Z", "number": "1", "name": "Import One", "phone": "628000000501", "pinHash": "x"},
  {"block": "Z", "number": "1", "name": "Import Two", "phone": "628000000502", "pinHash": "x"},
  {"block": "Z", "number": "2", "name": "Taken", "phone": "628000000101", "pinHash": "x"}
]') = ARRAY['628000000501', '628000000502'], 'new numbers are imported');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM houses WHERE block = 'Z'), 'housemates share a new house, a skipped row makes none');
SELECT pg_temp.expect((SELECT count(*) = 2 FROM users WHERE phone LIKE '6280000005%' AND role = 'RESIDENT' AND must_change_pin), 'imported as residents');
SELECT pg_temp.denied('SELECT admin_import_residents({resident_a}, ''[]'')', 'FORBIDDEN');

-- ---------- Deleting an RT ----------
SELECT pg_temp.expect((SELECT count(*) > 0 FROM ledger_entries WHERE rt_id = :'rt_b'), 'the RT to delete has cash entries');
SELECT pg_temp.denied('SELECT superadmin_delete_rt({chair_a}, {rt_b}, ''RT B'')', 'FORBIDDEN');
SELECT pg_temp.denied('SELECT superadmin_delete_rt({owner}, {rt_a}, ''x'')', 'RT_ACTIVE');
SELECT pg_temp.denied('SELECT superadmin_delete_rt({owner}, {rt_b}, ''x'')', 'INVALID_INPUT');
CREATE TEMP TABLE before_delete AS SELECT count(*) AS entries FROM ledger_entries WHERE rt_id <> :'rt_b';
SELECT superadmin_delete_rt('00000000-0000-0000-0000-00000000005a', id, name) AS files FROM rts WHERE id = :'rt_b' \gset
SELECT pg_temp.expect(NOT EXISTS (SELECT 1 FROM rts WHERE id = :'rt_b')
  AND NOT EXISTS (SELECT 1 FROM users WHERE rt_id = :'rt_b')
  AND NOT EXISTS (SELECT 1 FROM ledger_entries WHERE rt_id = :'rt_b'), 'the RT and its data are gone');
SELECT pg_temp.expect((SELECT count(*) FROM ledger_entries) = (SELECT entries FROM before_delete), 'other cash books are untouched');
SELECT pg_temp.denied('DELETE FROM ledger_entries', 'ledger_entries cannot be updated or deleted');

ROLLBACK;
