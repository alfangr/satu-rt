-- CCTV of public areas. A row only names a camera of the EZVIZ account; no video is stored here.
BEGIN;

CREATE TABLE cameras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rt_id uuid NOT NULL REFERENCES rts(id) ON DELETE CASCADE,
  name text NOT NULL,
  serial text NOT NULL,
  -- Only for a camera with video encryption on. The player in the browser needs it.
  verify_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- One camera belongs to one RT.
  CONSTRAINT cameras_serial_key UNIQUE (serial)
);
CREATE INDEX cameras_rt_id_idx ON cameras (rt_id);
ALTER TABLE cameras ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON cameras FROM anon, authenticated;
GRANT ALL ON cameras TO service_role;

CREATE FUNCTION admin_add_camera(p_actor uuid, p_name text, p_serial text, p_verify_code text)
RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_id uuid;
BEGIN
  INSERT INTO cameras (rt_id, name, serial, verify_code)
  VALUES (v_rt, p_name, p_serial, NULLIF(p_verify_code, '')) RETURNING id INTO v_id;
  -- The code never goes into the log.
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, 'CREATE', 'camera', v_id, jsonb_build_object('name', p_name));
  RETURN v_id;
END;
$$;

CREATE FUNCTION admin_delete_camera(p_actor uuid, p_id uuid)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
  v_name text;
BEGIN
  DELETE FROM cameras WHERE id = p_id AND rt_id = v_rt RETURNING name INTO v_name;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, 'DELETE', 'camera', p_id, jsonb_build_object('name', v_name));
END;
$$;

REVOKE EXECUTE ON FUNCTION admin_add_camera(uuid, text, text, text), admin_delete_camera(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_add_camera(uuid, text, text, text), admin_delete_camera(uuid, uuid) TO service_role;

COMMIT;
