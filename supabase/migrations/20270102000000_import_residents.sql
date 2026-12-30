-- Many residents at once, from a spreadsheet. Missing houses are created.
BEGIN;

-- p_rows: [{"block", "number", "name", "phone", "pinHash"}]. A phone number that already has an
-- account is skipped. Returns the phone numbers that were added.
CREATE FUNCTION admin_import_residents(p_actor uuid, p_rows jsonb)
RETURNS text[] LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_house uuid;
  v_user uuid;
  v_added text[] := '{}';
  r record;
BEGIN
  -- One import at a time per RT.
  PERFORM 1 FROM rts WHERE id = v_rt FOR UPDATE;
  FOR r IN SELECT * FROM jsonb_to_recordset(p_rows) AS x(block text, number text, name text, phone text, "pinHash" text) LOOP
    CONTINUE WHEN EXISTS (SELECT 1 FROM users WHERE phone = r.phone);
    INSERT INTO houses (rt_id, block, number) VALUES (v_rt, r.block, r.number) ON CONFLICT (rt_id, block, number) DO NOTHING;
    SELECT id INTO v_house FROM houses WHERE rt_id = v_rt AND block = r.block AND number = r.number;
    INSERT INTO users (rt_id, house_id, name, phone, role, pin_hash)
    VALUES (v_rt, v_house, r.name, r.phone, 'RESIDENT', r."pinHash") RETURNING id INTO v_user;
    INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
    VALUES (p_actor, 'IMPORT', 'user', v_user, jsonb_build_object('houseId', v_house));
    v_added := v_added || r.phone;
  END LOOP;
  RETURN v_added;
END;
$$;

REVOKE EXECUTE ON FUNCTION admin_import_residents(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_import_residents(uuid, jsonb) TO service_role;

COMMIT;
