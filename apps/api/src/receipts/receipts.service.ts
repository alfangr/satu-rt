import { HttpStatus, Injectable } from '@nestjs/common';
import { AppError, unwrap } from '../database.error.js';
import { SupabaseService } from '../supabase.service.js';
import { renderReceipt, type Receipt } from './receipt.pdf.js';

@Injectable()
export class ReceiptsRepository {
  constructor(private readonly supabase: SupabaseService) {}

  async find(paymentId: string): Promise<{ houseId: string; receipt: Receipt } | null> {
    const row = unwrap(
      await this.supabase.db
        .from('receipts')
        .select(
          'number, issued_at, voided_at, payment:payments!inner(house_id, method, total, items:payment_bills(period, amount), house:houses(block, number), verifier:users!payments_verified_by_fkey(name))',
        )
        .eq('payment_id', paymentId)
        .maybeSingle(),
    );
    if (!row) return null;
    const settings = unwrap(await this.supabase.db.from('settings').select('rt_name').eq('id', 1).maybeSingle());
    const { payment } = row;
    return {
      houseId: payment.house_id,
      receipt: {
        number: row.number,
        issuedAt: row.issued_at,
        voided: row.voided_at !== null,
        rtName: settings?.rt_name ?? 'SatuRT',
        house: payment.house ? `Blok ${payment.house.block} No. ${payment.house.number}` : '-',
        method: payment.method,
        recordedBy: payment.verifier?.name ?? '-',
        total: payment.total,
        months: payment.items
          .map((item) => ({ period: item.period.slice(0, 7), amount: item.amount }))
          .sort((a, b) => a.period.localeCompare(b.period)),
      },
    };
  }
}

@Injectable()
export class ReceiptsService {
  constructor(private readonly repository: ReceiptsRepository) {}

  /** Residents get receipts of their own house only. Others look like they do not exist. */
  async pdf(user: { role: 'ADMIN' | 'RESIDENT'; houseId: string | null }, paymentId: string) {
    const found = await this.repository.find(paymentId);
    if (!found || (user.role !== 'ADMIN' && found.houseId !== user.houseId)) {
      throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
    }
    return { number: found.receipt.number, bytes: await renderReceipt(found.receipt) };
  }
}
