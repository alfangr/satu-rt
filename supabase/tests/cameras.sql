-- Cameras stay inside their RT. Everything is rolled back.
BEGIN;

CREATE FUNCTION pg_temp.expect(p_ok boolean, p_label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_ok IS NOT TRUE THEN RAISE EXCEPTION 'FAILED: %', p_label; END IF;
END;
$$;

INSERT INTO users (id, name, phone, pin_hash, role) VALUES ('00000000-0000-0000-0000-00000000006a', 'Owner', '628000000600', 'x', 'SUPERADMIN');
SELECT superadmin_create_rt('00000000-0000-0000-0000-00000000006a', 'RT C', 'Chair C', '628000000601', 'CHAIR', 'x', 'A', '1') AS rt_c \gset
SELECT superadmin_create_rt('00000000-0000-0000-0000-00000000006a', 'RT D', 'Chair D', '628000000701', 'CHAIR', 'x', 'A', '1') AS rt_d \gset
SELECT id AS chair_c FROM users WHERE phone = '628000000601' \gset
SELECT id AS chair_d FROM users WHERE phone = '628000000701' \gset

SELECT admin_add_camera(:'chair_c', 'Pos Satpam', 'ABC123456', '') AS camera \gset
SELECT pg_temp.expect((SELECT rt_id = :'rt_c' AND verify_code IS NULL FROM cameras WHERE id = :'camera'), 'the camera belongs to the RT of the admin');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM audit_logs WHERE entity = 'camera' AND rt_id = :'rt_c'), 'adding is logged');

CREATE TEMP TABLE ids AS SELECT :'chair_d'::uuid AS chair_d, :'camera'::uuid AS camera;
DO $$
BEGIN
  BEGIN
    PERFORM admin_delete_camera(chair_d, camera) FROM ids;
    RAISE EXCEPTION 'another RT deleted the camera';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'NOT_FOUND' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM admin_add_camera(chair_d, 'Copy', 'ABC123456', NULL) FROM ids;
    RAISE EXCEPTION 'two RTs registered one camera';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END;
$$;

SELECT admin_delete_camera(:'chair_c', :'camera');
SELECT pg_temp.expect((SELECT count(*) = 0 FROM cameras), 'the admin of the RT can remove it');

SELECT admin_add_camera(:'chair_c', 'Masjid', 'ABC123456', 'ABCDEF');
SELECT admin_save_ezviz(:'chair_c', 'key-c', 'sealed', 'https://isgpopen.ezvizlife.com');
SELECT admin_save_ezviz(:'chair_c', 'key-c2', 'sealed', 'https://isgpopen.ezvizlife.com');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM ezviz_accounts WHERE rt_id = :'rt_c' AND app_key = 'key-c2'), 'one account per RT, replaced on save');
SELECT admin_delete_ezviz(:'chair_d');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM ezviz_accounts), 'another RT cannot disconnect it');
UPDATE rts SET is_active = false WHERE id = :'rt_c';
SELECT superadmin_delete_rt('00000000-0000-0000-0000-00000000006a', :'rt_c', 'RT C');
SELECT pg_temp.expect((SELECT count(*) = 0 FROM cameras), 'deleting an RT removes its cameras');
SELECT pg_temp.expect((SELECT count(*) = 0 FROM ezviz_accounts), 'and its EZVIZ account');

ROLLBACK;
