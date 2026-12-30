-- The superadmin removes a whole RT and everything in it. This cannot be undone.
BEGIN;

-- The cash ledger stays append-only. The one exception is removing the whole RT it belongs to,
-- which superadmin_delete_rt announces for the current transaction only.
CREATE OR REPLACE FUNCTION forbid_ledger_change() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF current_setting('saturt.deleting_rt', true) = OLD.rt_id::text THEN RETURN OLD; END IF;
  END IF;
  RAISE EXCEPTION 'ledger_entries cannot be updated or deleted';
END;
$$;

-- Only a switched off RT, and only with its exact name. Returns the stored files to remove.
CREATE FUNCTION superadmin_delete_rt(p_actor uuid, p_rt uuid, p_name text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_rt rts%ROWTYPE;
  v_files jsonb;
BEGIN
  PERFORM assert_superadmin(p_actor);
  SELECT * INTO v_rt FROM rts WHERE id = p_rt FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_rt.is_active THEN RAISE EXCEPTION 'RT_ACTIVE'; END IF;
  IF p_name IS DISTINCT FROM v_rt.name THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;

  v_files := jsonb_build_object(
    'proofs', COALESCE((SELECT jsonb_agg(proof_path) FROM payments WHERE rt_id = p_rt AND proof_path IS NOT NULL), '[]'::jsonb),
    'attachments', COALESCE((SELECT jsonb_agg(attachment_path) FROM ledger_entries WHERE rt_id = p_rt AND attachment_path IS NOT NULL), '[]'::jsonb),
    'assets', COALESCE((SELECT jsonb_agg(qris_path) FROM settings WHERE rt_id = p_rt AND qris_path IS NOT NULL), '[]'::jsonb));

  PERFORM set_config('saturt.deleting_rt', p_rt::text, true);
  -- Children first.
  DELETE FROM receipts WHERE rt_id = p_rt;
  DELETE FROM receipt_counters WHERE rt_id = p_rt;
  DELETE FROM ledger_entries WHERE rt_id = p_rt;
  DELETE FROM payment_bills WHERE payment_id IN (SELECT id FROM payments WHERE rt_id = p_rt);
  DELETE FROM payments WHERE rt_id = p_rt;
  DELETE FROM bills WHERE house_id IN (SELECT id FROM houses WHERE rt_id = p_rt);
  DELETE FROM audit_logs WHERE rt_id = p_rt OR actor_id IN (SELECT id FROM users WHERE rt_id = p_rt);
  DELETE FROM users WHERE rt_id = p_rt;
  DELETE FROM settings WHERE rt_id = p_rt;
  DELETE FROM houses WHERE rt_id = p_rt;
  DELETE FROM rts WHERE id = p_rt;
  PERFORM set_config('saturt.deleting_rt', '', true);

  INSERT INTO audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (p_actor, 'DELETE', 'rt', p_rt, jsonb_build_object('name', v_rt.name));
  RETURN v_files;
END;
$$;

REVOKE EXECUTE ON FUNCTION superadmin_delete_rt(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION superadmin_delete_rt(uuid, uuid, text) TO service_role;

COMMIT;
