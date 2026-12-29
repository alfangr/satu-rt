import type { Position, Role } from '@satu-rt/shared';
import { Supabase } from '../supabase';

export type UserRecord = {
  id: string;
  name: string;
  role: Role;
  /** Null only for the superadmin, who belongs to no RT. */
  rtId: string | null;
  position: Position | null;
  houseId: string | null;
  house: { block: string; number: string } | null;
  pinHash: string;
  isActive: boolean;
  mustChangePin: boolean;
  sessionVersion: number;
};

/** A user of an RT. Every route that touches RT data receives one. */
export type TenantUser = UserRecord & { rtId: string };

const columns =
  'id, name, role, position, rt_id, house_id, pin_hash, is_active, must_change_pin, session_version, house:houses(block, number), rt:rts(is_active)';

function unwrap<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

export class AuthRepository {
  constructor(private readonly supabase: Supabase) {}

  findByPhone(phone: string) {
    return this.findBy('phone', phone);
  }

  findById(id: string) {
    return this.findBy('id', id);
  }

  async claimLoginAttempt(userId: string): Promise<number> {
    return unwrap(await this.supabase.db.rpc('claim_login_attempt', { p_user_id: userId })) as number;
  }

  async hitRateLimit(key: string, windowSeconds: number, max: number): Promise<boolean> {
    return unwrap(
      await this.supabase.db.rpc('hit_rate_limit', { p_key: key, p_window_seconds: windowSeconds, p_max: max }),
    ) as boolean;
  }

  async clearLoginAttempts(userId: string): Promise<void> {
    unwrap(await this.supabase.db.from('users').update({ failed_attempts: 0, locked_until: null }).eq('id', userId));
  }

  /** Returns false if the session version changed in the meantime. */
  async updatePin(userId: string, pinHash: string, expectedVersion: number): Promise<boolean> {
    const rows = unwrap(
      await this.supabase.db
        .from('users')
        .update({
          pin_hash: pinHash,
          must_change_pin: false,
          session_version: expectedVersion + 1,
          failed_attempts: 0,
          locked_until: null,
        })
        .eq('id', userId)
        .eq('session_version', expectedVersion)
        .select('id'),
    );
    return (rows?.length ?? 0) === 1;
  }

  async audit(actorId: string, action: string): Promise<void> {
    unwrap(
      await this.supabase.db
        .from('audit_logs')
        .insert({ actor_id: actorId, action, entity: 'user', entity_id: actorId }),
    );
  }

  private async findBy(column: 'id' | 'phone', value: string): Promise<UserRecord | null> {
    const row = unwrap(await this.supabase.db.from('users').select(columns).eq(column, value).maybeSingle());
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      role: row.role,
      rtId: row.rt_id,
      position: row.position,
      houseId: row.house_id,
      house: row.house,
      pinHash: row.pin_hash,
      // Switching an RT off signs all of its users out.
      isActive: row.is_active && (row.rt?.is_active ?? true),
      mustChangePin: row.must_change_pin,
      sessionVersion: row.session_version,
    };
  }
}
