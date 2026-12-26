-- Counts a PIN attempt before it is verified, so parallel requests cannot exceed the limit.
-- Returns the attempt number (1 to 5), or 0 when the account is locked.
CREATE FUNCTION claim_login_attempt(p_user_id uuid) RETURNS integer
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_attempts integer;
  v_locked_until timestamptz;
BEGIN
  SELECT failed_attempts, locked_until INTO v_attempts, v_locked_until
  FROM users WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND OR v_locked_until > now() THEN
    RETURN 0;
  END IF;
  -- An expired lock starts a new round.
  IF v_locked_until IS NOT NULL THEN
    v_attempts := 0;
  END IF;
  v_attempts := v_attempts + 1;
  UPDATE users
  SET failed_attempts = v_attempts,
      locked_until = CASE WHEN v_attempts >= 5 THEN now() + interval '15 minutes' END
  WHERE id = p_user_id;
  RETURN v_attempts;
END;
$$;

-- Fixed-window counter. Returns false once the key exceeds p_max in the window.
CREATE FUNCTION hit_rate_limit(p_key text, p_window_seconds integer, p_max integer) RETURNS boolean
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_window timestamptz := to_timestamp(floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds);
  v_count integer;
BEGIN
  DELETE FROM rate_limits WHERE window_start < now() - interval '1 day';
  INSERT INTO rate_limits (key, window_start, count) VALUES (p_key, v_window, 1)
  ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1
  RETURNING count INTO v_count;
  RETURN v_count <= p_max;
END;
$$;

REVOKE EXECUTE ON FUNCTION claim_login_attempt(uuid), hit_rate_limit(text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION claim_login_attempt(uuid), hit_rate_limit(text, integer, integer)
  TO service_role;
