import type { AdminBill, Bill, BillKind, BillStatus } from '@satu-rt/shared';
import { unwrap } from '../database.error';
import { Supabase } from '../supabase';

type BillRow = { id: string; kind: BillKind; period: string; amount: number; due_date: string; status: BillStatus };
type AdminBillRow = BillRow & { house: { id: string; block: string; number: string } };

const columns = 'id, kind, period, amount, due_date, status';
// Bills carry no RT of their own: the inner join on the house filters them.
const ownColumns = `${columns}, house:houses!inner(rt_id)`;
const adminColumns = `${columns}, house:houses!inner(id, block, number)`;
const PAGE = 1000;

const toBill = ({ id, kind, period, amount, due_date, status }: BillRow): Bill => ({
  id,
  kind,
  period: period.slice(0, 7),
  amount,
  dueDate: due_date,
  status,
});
const toAdminBill = (row: AdminBillRow): AdminBill => ({ ...toBill(row), house: row.house });

/** The Data API caps a response at 1000 rows, so totals must read every page. */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const batch = unwrap(await page(from, from + PAGE - 1)) ?? [];
    rows.push(...batch);
    if (batch.length < PAGE) return rows;
  }
}

export class BillingRepository {
  constructor(private readonly supabase: Supabase) {}

  async listByHouse(rtId: string, houseId: string): Promise<Bill[]> {
    const rows = await readAll<BillRow>((from, to) =>
      this.supabase.db.from('bills').select(ownColumns).eq('house.rt_id', rtId).eq('house_id', houseId).order('period', { ascending: false }).range(from, to),
    );
    return rows.map(toBill);
  }

  async listByPeriod(rtId: string, period: string): Promise<AdminBill[]> {
    const rows = await readAll<AdminBillRow>((from, to) =>
      this.supabase.db.from('bills').select(adminColumns).eq('house.rt_id', rtId).eq('period', `${period}-01`).order('id').range(from, to),
    );
    return rows.map(toAdminBill);
  }

  async listByYear(rtId: string, year: string): Promise<AdminBill[]> {
    const rows = await readAll<AdminBillRow>((from, to) =>
      this.supabase.db.from('bills').select(adminColumns).eq('house.rt_id', rtId).gte('period', `${year}-01-01`).lte('period', `${year}-12-01`)
        .order('id').range(from, to),
    );
    return rows.map(toAdminBill);
  }

  /** Unpaid bills whose due date is before `today`, oldest first. */
  async listOverdue(rtId: string, today: string): Promise<AdminBill[]> {
    const rows = await readAll<AdminBillRow>((from, to) =>
      this.supabase.db.from('bills').select(adminColumns).eq('house.rt_id', rtId).eq('status', 'UNPAID').lt('due_date', today)
        .order('period').order('id').range(from, to),
    );
    return rows.map(toAdminBill);
  }

  async generate(period: string): Promise<number> {
    return unwrap(await this.supabase.db.rpc('generate_bills', { p_period: `${period}-01` })) as number;
  }

  async deleteBill(actorId: string, billId: string, currentPeriod: string): Promise<void> {
    unwrap(
      await this.supabase.db.rpc('admin_delete_bill', { p_actor: actorId, p_bill_id: billId, p_current: `${currentPeriod}-01` }),
    );
  }

  async addBills(actorId: string, houseIds: string[], periods: string[], amount: number, kind: BillKind): Promise<number> {
    return unwrap(
      await this.supabase.db.rpc('admin_add_bills_for_months', {
        p_actor: actorId,
        p_house_ids: houseIds,
        p_periods: periods.map((period) => `${period}-01`),
        p_amount: amount,
        p_kind: kind,
      }),
    ) as number;
  }
}
