-- Each RT connects its own EZVIZ developer account.
BEGIN;

CREATE TABLE ezviz_accounts (
  rt_id uuid PRIMARY KEY REFERENCES rts(id) ON DELETE CASCADE,
  app_key text NOT NULL,
  -- Encrypted by the application. The database never sees the secret.
  app_secret text NOT NULL,
  api_domain text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE ezviz_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ezviz_accounts FROM anon, authenticated;
GRANT ALL ON ezviz_accounts TO service_role;

CREATE FUNCTION admin_save_ezviz(p_actor uuid, p_app_key text, p_app_secret text, p_api_domain text)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
BEGIN
  INSERT INTO ezviz_accounts (rt_id, app_key, app_secret, api_domain) VALUES (v_rt, p_app_key, p_app_secret, p_api_domain)
  ON CONFLICT (rt_id) DO UPDATE
    SET app_key = excluded.app_key, app_secret = excluded.app_secret, api_domain = excluded.api_domain, updated_at = now();
  -- No key or secret in the log.
  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data) VALUES (p_actor, 'UPDATE_EZVIZ', 'settings', v_rt, '{}');
END;
$$;

CREATE FUNCTION admin_delete_ezviz(p_actor uuid)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt uuid := admin_rt(p_actor);
BEGIN
  DELETE FROM ezviz_accounts WHERE rt_id = v_rt;
  IF FOUND THEN
    INSERT INTO audit_logs (actor_id, action, entity, entity_id, data) VALUES (p_actor, 'DELETE_EZVIZ', 'settings', v_rt, '{}');
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION admin_save_ezviz(uuid, text, text, text), admin_delete_ezviz(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_save_ezviz(uuid, text, text, text), admin_delete_ezviz(uuid) TO service_role;

COMMIT;
