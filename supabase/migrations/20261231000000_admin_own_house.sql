-- An admin links their own account to a house of their RT, or unlinks it.
-- The first admin of an RT may be registered without a house.
BEGIN;

CREATE FUNCTION admin_set_own_house(p_actor uuid, p_house_id uuid)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
BEGIN
  IF p_house_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM houses WHERE id = p_house_id AND rt_id = v_rt AND is_active) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  UPDATE users SET house_id = p_house_id WHERE id = p_actor;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, 'UPDATE', 'user', p_actor, jsonb_build_object('houseId', p_house_id));
END;
$$;

REVOKE EXECUTE ON FUNCTION admin_set_own_house(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_set_own_house(uuid, uuid) TO service_role;

COMMIT;
