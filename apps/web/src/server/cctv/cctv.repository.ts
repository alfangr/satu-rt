import type { AdminCamera, Camera, NewCameraInput } from '@satu-rt/shared';
import { unwrap } from '../database.error';
import { Supabase } from '../supabase';

export type StoredAccount = { appKey: string; sealedSecret: string; apiDomain: string };

export class CctvRepository {
  constructor(private readonly supabase: Supabase) {}

  async list(rtId: string): Promise<Camera[]> {
    return unwrap(await this.supabase.db.from('cameras').select('id, name').eq('rt_id', rtId).order('name').order('id')) ?? [];
  }

  async adminList(rtId: string): Promise<AdminCamera[]> {
    const rows = unwrap(
      await this.supabase.db.from('cameras').select('id, name, serial, verify_code').eq('rt_id', rtId).order('name').order('id'),
    );
    return (rows ?? []).map(({ id, name, serial, verify_code }) => ({ id, name, serial, hasCode: Boolean(verify_code) }));
  }

  async find(rtId: string, id: string): Promise<{ serial: string; verifyCode: string | null } | null> {
    const row = unwrap(
      await this.supabase.db.from('cameras').select('serial, verify_code').eq('rt_id', rtId).eq('id', id).maybeSingle(),
    );
    return row && { serial: row.serial, verifyCode: row.verify_code };
  }

  /** The secret stays encrypted here; only the service opens it. */
  async account(rtId: string): Promise<StoredAccount | null> {
    const row = unwrap(
      await this.supabase.db.from('ezviz_accounts').select('app_key, app_secret, api_domain').eq('rt_id', rtId).maybeSingle(),
    );
    return row && { appKey: row.app_key, sealedSecret: row.app_secret, apiDomain: row.api_domain };
  }

  async saveAccount(actorId: string, account: StoredAccount): Promise<void> {
    unwrap(
      await this.supabase.db.rpc('admin_save_ezviz', {
        p_actor: actorId,
        p_app_key: account.appKey,
        p_app_secret: account.sealedSecret,
        p_api_domain: account.apiDomain,
      }),
    );
  }

  async removeAccount(actorId: string): Promise<void> {
    unwrap(await this.supabase.db.rpc('admin_delete_ezviz', { p_actor: actorId }));
  }

  async add(actorId: string, input: NewCameraInput): Promise<string> {
    return unwrap(
      await this.supabase.db.rpc('admin_add_camera', {
        p_actor: actorId,
        p_name: input.name,
        p_serial: input.serial,
        p_verify_code: input.verifyCode,
      }),
    ) as string;
  }

  async remove(actorId: string, id: string): Promise<void> {
    unwrap(await this.supabase.db.rpc('admin_delete_camera', { p_actor: actorId, p_id: id }));
  }
}
