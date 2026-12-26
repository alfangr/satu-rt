import { Injectable } from '@nestjs/common';
import type { AppSettings, House, HouseInput, Resident, ResidentInput, Role, SettingsInput } from '@satu-rt/shared';
import { unwrap } from '../database.error.js';
import { SupabaseService } from '../supabase.service.js';

type UserRow = { id: string; name: string; phone: string; role: Role; is_active: boolean };
type HouseRow = { id: string; block: string; number: string; is_active: boolean; users: UserRow[] };

// Never select pin_hash here: these rows go to the client.
const houseColumns = 'id, block, number, is_active, users(id, name, phone, role, is_active)';

const toResident = ({ id, name, phone, role, is_active }: UserRow): Resident => ({
  id,
  name,
  phone,
  role,
  isActive: is_active,
});

const toHouse = ({ id, block, number, is_active, users }: HouseRow): House => ({
  id,
  block,
  number,
  isActive: is_active,
  residents: users.map(toResident).sort((a, b) => a.name.localeCompare(b.name)),
});

@Injectable()
export class AdminRepository {
  constructor(private readonly supabase: SupabaseService) {}

  async listHouses(): Promise<House[]> {
    const rows = unwrap(await this.supabase.db.from('houses').select(houseColumns).limit(1000)) ?? [];
    const collator = new Intl.Collator('id', { numeric: true });
    return rows.map(toHouse).sort((a, b) => collator.compare(`${a.block} ${a.number}`, `${b.block} ${b.number}`));
  }

  async findHouse(id: string): Promise<House | null> {
    const row = unwrap(await this.supabase.db.from('houses').select(houseColumns).eq('id', id).maybeSingle());
    return row ? toHouse(row) : null;
  }

  async findResident(id: string): Promise<(Resident & { houseId: string | null }) | null> {
    const row = unwrap(
      await this.supabase.db.from('users').select('id, name, phone, role, is_active, house_id').eq('id', id).maybeSingle(),
    );
    return row ? { ...toResident(row), houseId: row.house_id } : null;
  }

  async saveHouse(actorId: string, id: string | null, input: HouseInput): Promise<string> {
    return unwrap(
      await this.supabase.db.rpc('admin_save_house', {
        p_actor: actorId,
        p_id: id as string,
        p_block: input.block,
        p_number: input.number,
        p_is_active: input.isActive,
      }),
    ) as string;
  }

  async saveResident(
    actorId: string,
    target: { id: string | null; houseId: string | null; pinHash: string | null },
    input: ResidentInput,
  ): Promise<string> {
    return unwrap(
      await this.supabase.db.rpc('admin_save_resident', {
        p_actor: actorId,
        p_id: target.id as string,
        p_house_id: target.houseId as string,
        p_name: input.name,
        p_phone: input.phone,
        p_role: input.role,
        p_is_active: input.isActive,
        p_pin_hash: target.pinHash as string,
      }),
    ) as string;
  }

  async resetPin(actorId: string, id: string, pinHash: string): Promise<void> {
    unwrap(await this.supabase.db.rpc('admin_reset_pin', { p_actor: actorId, p_id: id, p_pin_hash: pinHash }));
  }

  async getSettings(): Promise<AppSettings | null> {
    const row = unwrap(await this.supabase.db.from('settings').select('*').eq('id', 1).maybeSingle());
    if (!row) return null;
    return {
      rtName: row.rt_name,
      feeAmount: row.fee_amount,
      dueDay: row.due_day,
      bankName: row.bank_name,
      bankAccount: row.bank_account,
      bankHolder: row.bank_holder,
    };
  }

  async saveSettings(actorId: string, input: SettingsInput): Promise<void> {
    unwrap(
      await this.supabase.db.rpc('admin_save_settings', {
        p_actor: actorId,
        p_rt_name: input.rtName,
        p_fee_amount: input.feeAmount,
        p_due_day: input.dueDay,
        p_bank_name: input.bankName as string,
        p_bank_account: input.bankAccount as string,
        p_bank_holder: input.bankHolder as string,
      }),
    );
  }
}
