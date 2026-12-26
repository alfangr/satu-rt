-- Admin writes and their audit log entry happen in one transaction.
CREATE FUNCTION admin_save_house(p_actor uuid, p_id uuid, p_block text, p_number text, p_is_active boolean)
RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_id uuid := p_id;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO houses (block, number, is_active) VALUES (p_block, p_number, p_is_active) RETURNING id INTO v_id;
  ELSE
    UPDATE houses SET block = p_block, number = p_number, is_active = p_is_active WHERE id = p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  END IF;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, CASE WHEN p_id IS NULL THEN 'CREATE' ELSE 'UPDATE' END, 'house', v_id,
          jsonb_build_object('block', p_block, 'number', p_number, 'isActive', p_is_active));
  RETURN v_id;
END;
$$;

-- p_pin_hash is required when creating and ignored when updating.
CREATE FUNCTION admin_save_resident(
  p_actor uuid, p_id uuid, p_house_id uuid, p_name text, p_phone text, p_role "Role", p_is_active boolean, p_pin_hash text
) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_id uuid := p_id;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO users (house_id, name, phone, role, is_active, pin_hash)
    VALUES (p_house_id, p_name, p_phone, p_role, p_is_active, p_pin_hash) RETURNING id INTO v_id;
  ELSE
    UPDATE users SET name = p_name, phone = p_phone, role = p_role, is_active = p_is_active WHERE id = p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  END IF;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, CASE WHEN p_id IS NULL THEN 'CREATE' ELSE 'UPDATE' END, 'user', v_id,
          jsonb_build_object('role', p_role, 'isActive', p_is_active));
  RETURN v_id;
END;
$$;

CREATE FUNCTION admin_reset_pin(p_actor uuid, p_id uuid, p_pin_hash text)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  UPDATE users
  SET pin_hash = p_pin_hash, must_change_pin = true, session_version = session_version + 1,
      failed_attempts = 0, locked_until = NULL
  WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id) VALUES (p_actor, 'RESET_PIN', 'user', p_id);
END;
$$;

CREATE FUNCTION admin_save_settings(
  p_actor uuid, p_rt_name text, p_fee_amount integer, p_due_day integer,
  p_bank_name text, p_bank_account text, p_bank_holder text
) RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  INSERT INTO settings (id, rt_name, fee_amount, due_day, bank_name, bank_account, bank_holder)
  VALUES (1, p_rt_name, p_fee_amount, p_due_day, p_bank_name, p_bank_account, p_bank_holder)
  ON CONFLICT (id) DO UPDATE SET
    rt_name = excluded.rt_name, fee_amount = excluded.fee_amount, due_day = excluded.due_day,
    bank_name = excluded.bank_name, bank_account = excluded.bank_account, bank_holder = excluded.bank_holder,
    updated_at = now();
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, 'UPDATE', 'settings', '1', jsonb_build_object('feeAmount', p_fee_amount, 'dueDay', p_due_day));
END;
$$;

REVOKE EXECUTE ON FUNCTION
  admin_save_house(uuid, uuid, text, text, boolean),
  admin_save_resident(uuid, uuid, uuid, text, text, "Role", boolean, text),
  admin_reset_pin(uuid, uuid, text),
  admin_save_settings(uuid, text, integer, integer, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  admin_save_house(uuid, uuid, text, text, boolean),
  admin_save_resident(uuid, uuid, uuid, text, text, "Role", boolean, text),
  admin_reset_pin(uuid, uuid, text),
  admin_save_settings(uuid, text, integer, integer, text, text, text)
  TO service_role;
