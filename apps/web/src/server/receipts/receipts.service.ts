import type { Role } from '@satu-rt/shared';
import { HttpStatus } from '../http-status';
import { AppError, unwrap } from '../database.error';
import { Supabase } from '../supabase';
import { renderReceipt, type Receipt } from './receipt.pdf';

const columns =
  'number, issued_at, voided_at, rt:rts!inner(name), payment:payments!inner(house_id, method, total, items:payment_bills(kind, period, amount), house:houses(block, number), verifier:users!payments_verified_by_fkey(name))';

export type StoredReceipt = Omit<Receipt, 'verifyUrl'>;
/** What anyone holding a receipt may see: no names. */
export type PublicReceipt = Omit<StoredReceipt, 'recordedBy' | 'method'>;

export class ReceiptsRepository {
  constructor(private readonly supabase: Supabase) {}

  /** Without an RT only for the public check of one receipt by its random payment id. */
  async find(rtId: string | null, paymentId: string): Promise<{ houseId: string; receipt: StoredReceipt } | null> {
    let query = this.supabase.db.from('receipts').select(columns).eq('payment_id', paymentId);
    if (rtId) query = query.eq('rt_id', rtId);
    const row = unwrap(await query.maybeSingle());
    if (!row) return null;
    const { payment } = row;
    return {
      houseId: payment.house_id,
      receipt: {
        number: row.number,
        issuedAt: row.issued_at,
        voided: row.voided_at !== null,
        rtName: row.rt.name,
        house: payment.house ? `Blok ${payment.house.block} No. ${payment.house.number}` : '-',
        method: payment.method,
        recordedBy: payment.verifier?.name ?? '-',
        total: payment.total,
        months: payment.items
          .map((item) => ({ kind: item.kind, period: item.period.slice(0, 7), amount: item.amount }))
          .sort((a, b) => a.period.localeCompare(b.period) || a.kind.localeCompare(b.kind)),
      },
    };
  }
}

export class ReceiptsService {
  constructor(private readonly repository: ReceiptsRepository) {}

  /** Residents get receipts of their own house only. Others look like they do not exist. */
  async pdf(user: { rtId: string; role: Role; houseId: string | null }, paymentId: string, origin: string) {
    const found = await this.repository.find(user.rtId, paymentId);
    if (!found || (user.role !== 'ADMIN' && found.houseId !== user.houseId)) {
      throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
    }
    const verifyUrl = `${origin}/verify/${paymentId}`;
    return { number: found.receipt.number, bytes: await renderReceipt({ ...found.receipt, verifyUrl }) };
  }

  /** Null when there is no such receipt, also for text that is not an id at all. */
  async verify(paymentId: string): Promise<PublicReceipt | null> {
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(paymentId)) return null;
    const found = await this.repository.find(null, paymentId);
    if (!found) return null;
    const { number, issuedAt, voided, rtName, house, total, months } = found.receipt;
    return { number, issuedAt, voided, rtName, house, total, months };
  }
}
