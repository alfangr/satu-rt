CREATE FUNCTION pg_temp.expect(p_ok boolean, p_label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_ok IS NOT TRUE THEN RAISE EXCEPTION 'FAILED: %', p_label; END IF;
  RAISE NOTICE 'ok: %', p_label;
END;
$$;
SELECT pg_temp.expect((SELECT count(*) = 1 AND min(name) = 'RT Lama' FROM rts), 'the old data is one RT with its name');
SELECT pg_temp.expect((SELECT fee_amount = 100 FROM settings), 'settings are kept');
SELECT pg_temp.expect((SELECT position = 'OFFICER' FROM users WHERE role = 'ADMIN') AND (SELECT position IS NULL FROM users WHERE role = 'RESIDENT'), 'admins become officers');
SELECT pg_temp.expect((SELECT (cash_month(id, '2026-12-01') ->> 'balance')::int = 1100 FROM rts), 'the cash balance is unchanged');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM receipts r JOIN rts t ON t.id = r.rt_id) AND (SELECT last_number = 1 FROM receipt_counters), 'receipts and numbering are kept');
SELECT pg_temp.expect((SELECT count(*) > 0 AND count(*) = count(rt_id) FROM audit_logs), 'the audit log belongs to the RT');
SELECT pg_temp.expect((SELECT tgenabled = 'O' FROM pg_trigger WHERE tgname = 'ledger_append_only'), 'the cash ledger is append-only again');
SELECT pg_temp.expect(NOT has_function_privilege('anon', 'cash_month(uuid, date)', 'execute')
  AND NOT has_function_privilege('anon', 'superadmin_create_rt(uuid, text, text, text, "Position", text, text, text)', 'execute')
  AND NOT has_table_privilege('anon', 'rts', 'select'), 'nothing is open without the secret key');
