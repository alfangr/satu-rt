import type { AdminCamera, Camera, NewCameraInput } from '@satu-rt/shared';
import { unwrap } from '../database.error';
import { Supabase } from '../supabase';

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
