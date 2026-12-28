-- Creates the period's bill for every active house that does not have one. Safe to run repeatedly.
CREATE FUNCTION generate_bills(p_period date) RETURNS integer
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_fee integer;
  v_due_day integer;
  v_count integer;
BEGIN
  SELECT fee_amount, due_day INTO v_fee, v_due_day FROM settings WHERE id = 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'NO_SETTINGS'; END IF;
  INSERT INTO bills (house_id, period, amount, due_date)
  SELECT id, p_period, v_fee, p_period + (v_due_day - 1) FROM houses WHERE is_active
  ON CONFLICT (house_id, period) DO NOTHING;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Old arrears entered by an admin.
CREATE FUNCTION admin_add_bill(p_actor uuid, p_house_id uuid, p_period date, p_amount integer)
RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_due_day integer;
  v_id uuid;
BEGIN
  SELECT due_day INTO v_due_day FROM settings WHERE id = 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'NO_SETTINGS'; END IF;
  IF NOT EXISTS (SELECT 1 FROM houses WHERE id = p_house_id) THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  INSERT INTO bills (house_id, period, amount, due_date)
  VALUES (p_house_id, p_period, p_amount, p_period + (v_due_day - 1)) RETURNING id INTO v_id;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, 'CREATE', 'bill', v_id, jsonb_build_object('period', p_period, 'amount', p_amount));
  RETURN v_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION generate_bills(date), admin_add_bill(uuid, uuid, date, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION generate_bills(date), admin_add_bill(uuid, uuid, date, integer)
  TO service_role;
