import type { ActivityFilter, ActivitySubject } from '@satu-rt/shared';
import { unwrap } from '../database.error';
import { Supabase } from '../supabase';

export type LogRow = {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  data: Record<string, unknown>;
  at: string;
  actor: { name: string; role: 'ADMIN' | 'RESIDENT' | 'SUPERADMIN' };
};

const signIns = ['LOGIN', 'CHANGE_PIN'];
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export class ActivityRepository {
  constructor(private readonly supabase: Supabase) {}

  async list(rtId: string, filter: ActivityFilter, before: string | undefined, limit: number): Promise<LogRow[]> {
    let query = this.supabase.db
      .from('audit_logs')
      .select('id, action, entity, entity_id, data, created_at, actor:users!audit_logs_actor_id_fkey(name, role)')
      .eq('rt_id', rtId);
    if (filter === 'payments') query = query.eq('entity', 'payment');
    if (filter === 'cash') query = query.eq('entity', 'ledger_entry');
    if (filter === 'bills') query = query.eq('entity', 'bill');
    if (filter === 'people') query = query.in('entity', ['house', 'user']).not('action', 'in', `(${signIns.join(',')})`);
    if (filter === 'settings') query = query.in('entity', ['settings', 'rt', 'camera']);
    if (filter === 'login') query = query.in('action', signIns);
    if (before) query = query.lt('created_at', before);
    const rows = unwrap(await query.order('created_at', { ascending: false }).order('id').limit(limit));
    return (rows ?? []).map((row) => ({
      id: row.id,
      action: row.action,
      entity: row.entity,
      entityId: row.entity_id,
      data: (row.data ?? {}) as Record<string, unknown>,
      at: row.created_at,
      actor: row.actor,
    }));
  }

  /** Names and numbers behind the logged ids, looked up inside this RT only. Keyed by id. */
  async describe(rtId: string, rows: LogRow[]): Promise<Map<string, ActivitySubject>> {
    const ids = (entity: string) => [...new Set(rows.filter((row) => row.entity === entity && uuid.test(row.entityId)).map((row) => row.entityId))];
    const found = new Map<string, ActivitySubject>();
    const db = this.supabase.db;
    const [payments, entries, users, houses, bills] = [ids('payment'), ids('ledger_entry'), ids('user'), ids('house'), ids('bill')];

    await Promise.all([
      payments.length &&
        db.from('payments')
          .select('id, total, method, reject_reason, house:houses(block, number), items:payment_bills(kind, period)')
          .eq('rt_id', rtId).in('id', payments)
          .then((result) => {
            for (const row of unwrap(result) ?? []) {
              found.set(row.id, {
                house: row.house ?? undefined,
                amount: row.total,
                method: row.method,
                reason: row.reject_reason ?? undefined,
                months: row.items
                  .map((item) => ({ kind: item.kind, period: item.period.slice(0, 7) }))
                  .sort((a, b) => a.period.localeCompare(b.period)),
              });
            }
          }),
      entries.length &&
        Promise.all([
          db.from('ledger_entries').select('id, type, category, description, amount').eq('rt_id', rtId).in('id', entries),
          db.from('ledger_entries').select('reversal_of, reason').eq('rt_id', rtId).in('reversal_of', entries),
        ]).then(([originals, reversals]) => {
          const reasons = new Map((unwrap(reversals) ?? []).map((row) => [row.reversal_of, row.reason]));
          for (const row of unwrap(originals) ?? []) {
            found.set(row.id, {
              amount: row.amount,
              ledger: { type: row.type, category: row.category, description: row.description },
              reason: reasons.get(row.id) ?? undefined,
            });
          }
        }),
      users.length &&
        db.from('users').select('id, name, house:houses(block, number)').eq('rt_id', rtId).in('id', users).then((result) => {
          for (const row of unwrap(result) ?? []) found.set(row.id, { name: row.name, house: row.house ?? undefined });
        }),
      houses.length &&
        db.from('houses').select('id, block, number').eq('rt_id', rtId).in('id', houses).then((result) => {
          for (const row of unwrap(result) ?? []) found.set(row.id, { house: { block: row.block, number: row.number } });
        }),
      bills.length && this.billHouses(rtId, rows, bills, found),
    ]);
    return found;
  }

  /** A deleted bill is gone, but its log entry kept the house. */
  private async billHouses(rtId: string, rows: LogRow[], billIds: string[], found: Map<string, ActivitySubject>) {
    const db = this.supabase.db;
    const deleted = rows.flatMap((row) => (row.entity === 'bill' && typeof row.data.houseId === 'string' ? [row] : []));
    const [bills, houses] = await Promise.all([
      db.from('bills').select('id, house:houses!inner(block, number, rt_id)').eq('house.rt_id', rtId).in('id', billIds),
      deleted.length ? db.from('houses').select('id, block, number').eq('rt_id', rtId).in('id', deleted.map((row) => row.data.houseId as string)) : null,
    ]);
    for (const row of unwrap(bills) ?? []) found.set(row.id, { house: { block: row.house.block, number: row.house.number } });
    const byId = new Map(((houses && unwrap(houses)) ?? []).map((house) => [house.id, house]));
    for (const row of deleted) {
      const house = byId.get(row.data.houseId as string);
      if (house) found.set(row.entityId, { house: { block: house.block, number: house.number } });
    }
  }
}
