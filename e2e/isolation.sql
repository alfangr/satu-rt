-- Data for isolation.spec.ts: RT X tries to reach RT Y. RT Z is switched off. All PINs are the sample PIN.
INSERT INTO rts (id, name, is_active) VALUES
  ('10000000-0000-4000-8000-000000000001', 'RT X', true),
  ('20000000-0000-4000-8000-000000000001', 'RT Y', true),
  ('30000000-0000-4000-8000-000000000001', 'RT Z', false);
INSERT INTO settings (rt_id, fee_amount, due_day, bank_name, bank_account) VALUES
  ('10000000-0000-4000-8000-000000000001', 50000, 10, 'Bank X', '111'),
  ('20000000-0000-4000-8000-000000000001', 90000, 5, 'Bank Y', '222');
INSERT INTO houses (rt_id, id, block, number) VALUES
  ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'A', '1'),
  ('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'A', '1');
INSERT INTO users (rt_id, id, house_id, name, phone, role, position, must_change_pin, pin_hash)
SELECT v.rt, v.id, v.house, v.name, v.phone, v.role::"Role", v.position::"Position", false,
       (SELECT pin_hash FROM users WHERE phone = '6281200000001')
FROM (VALUES
  ('10000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-00000000000a'::uuid, '10000000-0000-4000-8000-000000000002'::uuid, 'Chair X', '6281300000001', 'ADMIN', 'CHAIR'),
  ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000002', 'Officer X', '6281300000002', 'ADMIN', 'OFFICER'),
  ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-00000000000c', '10000000-0000-4000-8000-000000000002', 'Resident X', '6281300000003', 'RESIDENT', NULL),
  ('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-000000000002', 'Chair Y', '6281400000001', 'ADMIN', 'CHAIR'),
  ('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000c', '20000000-0000-4000-8000-000000000002', 'Resident Y', '6281400000003', 'RESIDENT', NULL),
  ('30000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-00000000000a', NULL, 'Chair Z', '6281500000001', 'ADMIN', 'CHAIR')
) AS v (rt, id, house, name, phone, role, position);

-- One of everything in RT Y, written by the same functions the app uses.
DO $$
DECLARE
  admin uuid := '20000000-0000-4000-8000-00000000000a';
  resident uuid := '20000000-0000-4000-8000-00000000000c';
  house uuid := '20000000-0000-4000-8000-000000000002';
  today date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  month date := date_trunc('month', now() AT TIME ZONE 'Asia/Jakarta')::date;
BEGIN
  PERFORM admin_add_bill(admin, house, '2020-01-01', 90000);
  PERFORM create_payment(house, resident, month, 1, 90000, 'QRIS', 'y-pending-proof', 'seed-pending');
  PERFORM admin_add_bill(admin, house, '2020-02-01', 90000);
  PERFORM record_cash_payment(admin, house, month, today, 1, 90000, 'seed-cash');
  PERFORM admin_add_bill(admin, house, '2020-03-01', 90000);
  PERFORM add_cash_entry(admin, 'OPENING', 'OPENING', 'Y opening', 700000, today, today, NULL, 'seed-opening');
  -- The monthly job of the other test then has nothing left to do.
  PERFORM generate_bills(month);
END;
$$;
