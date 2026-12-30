-- Adding one bill to many houses for several months at once, all or nothing.
BEGIN;

-- Bills that already exist are skipped. Returns how many were added.
CREATE FUNCTION admin_add_bills_for_months(p_actor uuid, p_house_ids uuid[], p_periods date[], p_amount integer, p_kind "BillKind")
RETURNS integer LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_period date;
  v_count integer := 0;
BEGIN
  FOREACH v_period IN ARRAY p_periods LOOP
    v_count := v_count + admin_add_bills(p_actor, p_house_ids, v_period, p_amount, p_kind);
  END LOOP;
  RETURN v_count;
END;
$$;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

COMMIT;
