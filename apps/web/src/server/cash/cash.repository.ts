import type { CashMonth, LedgerType } from '@satu-rt/shared';
import { unwrap } from '../database.error';
import { Supabase } from '../supabase';

export type NewEntry = {
  actorId: string;
  type: LedgerType;
  category: string;
  description: string;
  amount: number;
  date: string;
  today: string;
  attachmentPath: string | null;
  idempotencyKey: string;
};

export class CashRepository {
  constructor(private readonly supabase: Supabase) {}

  async month(rtId: string, month: string): Promise<CashMonth> {
    return unwrap(await this.supabase.db.rpc('cash_month', { p_rt: rtId, p_from: `${month}-01` })) as unknown as CashMonth;
  }

  async add(entry: NewEntry): Promise<string> {
    return unwrap(
      await this.supabase.db.rpc('add_cash_entry', {
        p_actor: entry.actorId,
        p_type: entry.type,
        p_category: entry.category,
        p_description: entry.description,
        p_amount: entry.amount,
        p_date: entry.date,
        p_today: entry.today,
        // The generated type does not know this argument may be null.
        p_attachment_path: entry.attachmentPath as string,
        p_key: entry.idempotencyKey,
      }),
    ) as string;
  }

  async reverse(actorId: string, entryId: string, reason: string, today: string): Promise<void> {
    unwrap(
      await this.supabase.db.rpc('reverse_cash_entry', {
        p_actor: actorId,
        p_entry_id: entryId,
        p_reason: reason,
        p_today: today,
      }),
    );
  }

  async attachmentPath(rtId: string, entryId: string): Promise<string | null> {
    const row = unwrap(
      await this.supabase.db.from('ledger_entries').select('attachment_path').eq('rt_id', rtId).eq('id', entryId).maybeSingle(),
    );
    return row?.attachment_path ?? null;
  }
}
