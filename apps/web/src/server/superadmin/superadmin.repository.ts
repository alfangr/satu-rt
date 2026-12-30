import type { NewRtInput, Position, Rt } from '@satu-rt/shared';
import { unwrap } from '../database.error';
import type { Bucket } from '../storage.service';
import { Supabase } from '../supabase';

// Admins only, and never pin_hash: these rows go to the client.
const columns = 'id, name, is_active, users(id, name, phone, position, is_active)';

export class SuperadminRepository {
  constructor(private readonly supabase: Supabase) {}

  async listRts(): Promise<Rt[]> {
    const rows = unwrap(
      await this.supabase.db.from('rts').select(columns).eq('users.role', 'ADMIN').order('name').order('id').limit(1000),
    );
    return (rows ?? []).map(({ id, name, is_active, users }) => ({
      id,
      name,
      isActive: is_active,
      admins: users
        .map((user) => ({ id: user.id, name: user.name, phone: user.phone, position: user.position!, isActive: user.is_active }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }));
  }

  async createRt(actorId: string, input: NewRtInput, pinHash: string): Promise<string> {
    return unwrap(
      await this.supabase.db.rpc('superadmin_create_rt', {
        p_actor: actorId,
        p_rt_name: input.rtName,
        p_name: input.name,
        p_phone: input.phone,
        p_position: input.position,
        p_pin_hash: pinHash,
        // The generated types do not know these arguments may be null.
        p_block: (input.block || null) as string,
        p_number: (input.number || null) as string,
      }),
    ) as string;
  }

  async setRtActive(actorId: string, rtId: string, isActive: boolean): Promise<void> {
    unwrap(await this.supabase.db.rpc('superadmin_set_rt_active', { p_actor: actorId, p_rt: rtId, p_is_active: isActive }));
  }

  /** Returns the stored files the RT leaves behind, per bucket. */
  async deleteRt(actorId: string, rtId: string, name: string): Promise<Record<Bucket, string[]>> {
    return unwrap(
      await this.supabase.db.rpc('superadmin_delete_rt', { p_actor: actorId, p_rt: rtId, p_name: name }),
    ) as Record<Bucket, string[]>;
  }

  async setPosition(actorId: string, userId: string, position: Position): Promise<void> {
    unwrap(await this.supabase.db.rpc('superadmin_set_position', { p_actor: actorId, p_user: userId, p_position: position }));
  }

  async resetPin(actorId: string, userId: string, pinHash: string): Promise<void> {
    unwrap(await this.supabase.db.rpc('superadmin_reset_pin', { p_actor: actorId, p_user: userId, p_pin_hash: pinHash }));
  }
}
