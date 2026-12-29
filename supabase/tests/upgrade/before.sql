-- A database as it is before the multi-RT migration, with a bit of everything.
INSERT INTO settings (id, rt_name, fee_amount, due_day) VALUES (1, 'RT Lama', 100, 10);
INSERT INTO houses (id, block, number) VALUES ('00000000-0000-0000-0000-000000000001', 'A', '1');
INSERT INTO users (id, house_id, name, phone, pin_hash, role) VALUES
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 'Admin', '628000000001', 'x', 'ADMIN'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000001', 'Resident', '628000000002', 'x', 'RESIDENT');
SELECT record_cash_payment('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', '2026-12-01', '2026-12-29', 1, 100, 'k');
SELECT add_cash_entry('00000000-0000-0000-0000-00000000000a', 'OPENING', 'OPENING', 'Start', 1000, '2026-12-01', '2026-12-29', NULL, 'o');
