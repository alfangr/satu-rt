import type { AdminPayment, BillKind, PaymentMethod, PaymentStatus, PaymentSummary } from '@satu-rt/shared';
import { unwrap } from '../database.error';
import { Supabase } from '../supabase';

const columns = 'id, method, total, status, reject_reason, created_at, items:payment_bills(kind, period, amount), receipt:receipts(number, voided_at)';
const adminColumns = `${columns}, proof_path, house:houses!inner(id, block, number), payer:users!payments_created_by_fkey(name)`;

type Row = {
  id: string;
  method: PaymentMethod;
  total: number;
  status: PaymentStatus;
  reject_reason: string | null;
  created_at: string;
  items: { kind: BillKind; period: string; amount: number }[];
  /** A list because the unique rule is an index; it holds at most one. */
  receipt: { number: string; voided_at: string | null }[];
};
type AdminRow = Row & {
  proof_path: string | null;
  house: { id: string; block: string; number: string };
  payer: { name: string };
};

const toSummary = (row: Row): PaymentSummary => ({
  id: row.id,
  method: row.method,
  total: row.total,
  status: row.status,
  rejectReason: row.reject_reason,
  createdAt: row.created_at,
  receipt: row.receipt[0] ? { number: row.receipt[0].number, voided: row.receipt[0].voided_at !== null } : null,
  months: row.items
    .map(({ kind, period, amount }) => ({ kind, period: period.slice(0, 7), amount }))
    .sort((a, b) => a.period.localeCompare(b.period) || a.kind.localeCompare(b.kind)),
});
const toAdmin = (row: AdminRow): AdminPayment => ({ ...toSummary(row), house: row.house, payerName: row.payer.name });

export type NewPayment = {
  houseId: string;
  userId: string;
  currentPeriod: string;
  count: number;
  expectedTotal: number;
  method: PaymentMethod;
  proofPath: string;
  idempotencyKey: string;
};

export class PaymentsRepository {
  constructor(private readonly supabase: Supabase) {}

  async payableMonths(rtId: string, houseId: string, currentPeriod: string) {
    const rows =
      unwrap(
        await this.supabase.db.rpc('payable_months', { p_rt: rtId, p_house_id: houseId, p_current: `${currentPeriod}-01` }),
      ) ?? [];
    return rows.map((row) => ({
      kind: row.kind,
      period: row.period.slice(0, 7),
      amount: row.amount,
      dueDate: row.due_date,
      billed: row.bill_id !== null,
    }));
  }

  async listByHouse(rtId: string, houseId: string): Promise<PaymentSummary[]> {
    const rows = unwrap(
      await this.supabase.db
        .from('payments')
        .select(columns)
        .eq('rt_id', rtId)
        .eq('house_id', houseId)
        .order('created_at', { ascending: false })
        .limit(50),
    );
    return (rows ?? []).map(toSummary);
  }

  async listPending(rtId: string): Promise<AdminPayment[]> {
    const rows = unwrap(
      await this.supabase.db.from('payments').select(adminColumns).eq('rt_id', rtId).eq('status', 'PENDING').order('created_at').limit(500),
    );
    return (rows ?? []).map(toAdmin);
  }

  async find(rtId: string, id: string): Promise<{ payment: AdminPayment; proofPath: string | null } | null> {
    const row = unwrap(await this.supabase.db.from('payments').select(adminColumns).eq('rt_id', rtId).eq('id', id).maybeSingle());
    return row ? { payment: toAdmin(row), proofPath: row.proof_path } : null;
  }

  async create(input: NewPayment): Promise<string> {
    return unwrap(
      await this.supabase.db.rpc('create_payment', {
        p_house_id: input.houseId,
        p_user_id: input.userId,
        p_current: `${input.currentPeriod}-01`,
        p_count: input.count,
        p_expected_total: input.expectedTotal,
        p_method: input.method,
        p_proof_path: input.proofPath,
        p_key: input.idempotencyKey,
      }),
    ) as string;
  }

  async approve(actorId: string, paymentId: string, today: string): Promise<void> {
    unwrap(
      await this.supabase.db.rpc('approve_payment', { p_actor: actorId, p_payment_id: paymentId, p_today: today }),
    );
  }

  async reject(actorId: string, paymentId: string, reason: string, currentPeriod: string): Promise<void> {
    unwrap(
      await this.supabase.db.rpc('reject_payment', {
        p_actor: actorId,
        p_payment_id: paymentId,
        p_reason: reason,
        p_current: `${currentPeriod}-01`,
      }),
    );
  }

  async recordCash(input: {
    actorId: string;
    houseId: string;
    currentPeriod: string;
    today: string;
    count: number;
    expectedTotal: number;
    idempotencyKey: string;
  }): Promise<string> {
    return unwrap(
      await this.supabase.db.rpc('record_cash_payment', {
        p_actor: input.actorId,
        p_house_id: input.houseId,
        p_current: `${input.currentPeriod}-01`,
        p_today: input.today,
        p_count: input.count,
        p_expected_total: input.expectedTotal,
        p_key: input.idempotencyKey,
      }),
    ) as string;
  }

  async bankAndQris(rtId: string) {
    return unwrap(
      await this.supabase.db
        .from('settings')
        .select('bank_name, bank_account, bank_holder, qris_path')
        .eq('rt_id', rtId)
        .maybeSingle(),
    );
  }

  async saveQris(actorId: string, path: string): Promise<void> {
    unwrap(await this.supabase.db.rpc('admin_save_qris', { p_actor: actorId, p_path: path }));
  }
}
