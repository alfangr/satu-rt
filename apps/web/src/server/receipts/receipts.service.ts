import type { Role } from '@satu-rt/shared';
import { HttpStatus } from '../http-status';
import { AppError, unwrap } from '../database.error';
import { Supabase } from '../supabase';
import { renderReceipt, type Receipt } from './receipt.pdf';

export class ReceiptsRepository {
  constructor(private readonly supabase: Supabase) {}

  async find(rtId: string, paymentId: string): Promise<{ houseId: string; receipt: Receipt } | null> {
    const row = unwrap(
      await this.supabase.db
        .from('receipts')
        .select(
          'number, issued_at, voided_at, rt:rts!inner(name), payment:payments!inner(house_id, method, total, items:payment_bills(kind, period, amount), house:houses(block, number), verifier:users!payments_verified_by_fkey(name))',
        )
        .eq('rt_id', rtId)
        .eq('payment_id', paymentId)
        .maybeSingle(),
    );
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
  async pdf(user: { rtId: string; role: Role; houseId: string | null }, paymentId: string) {
    const found = await this.repository.find(user.rtId, paymentId);
    if (!found || (user.role !== 'ADMIN' && found.houseId !== user.houseId)) {
      throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
    }
    return { number: found.receipt.number, bytes: await renderReceipt(found.receipt) };
  }
}
