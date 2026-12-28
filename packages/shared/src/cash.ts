import { z } from 'zod';
import { rupiahSchema } from './money.js';
import { periodSchema } from './billing.js';

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const attachmentTypes = ['image/jpeg', 'image/png', 'application/pdf'] as const;
export const attachmentUploadSchema = z.object({ contentType: z.enum(attachmentTypes) });

export type LedgerType = 'OPENING' | 'INCOME' | 'EXPENSE';

/** Stored codes and the words users see. DUES is only written by payments. */
export const incomeCategories = { DONATION: 'Sumbangan', OTHER: 'Lain-lain' } as const;
export const expenseCategories = {
  SECURITY: 'Keamanan',
  CLEANING: 'Kebersihan',
  UTILITIES: 'Listrik dan air',
  MAINTENANCE: 'Perbaikan',
  SOCIAL: 'Sosial',
  EVENTS: 'Kegiatan',
  OTHER: 'Lain-lain',
} as const;
const categoryLabels: Record<string, string> = {
  ...incomeCategories,
  ...expenseCategories,
  DUES: 'Iuran',
  OPENING: 'Saldo awal',
};
export const categoryLabel = (code: string) => categoryLabels[code] ?? code;

const allowed: Record<LedgerType, string[]> = {
  OPENING: ['OPENING'],
  INCOME: Object.keys(incomeCategories),
  EXPENSE: Object.keys(expenseCategories),
};

export const cashEntrySchema = z
  .object({
    type: z.enum(['OPENING', 'INCOME', 'EXPENSE']),
    category: z.string(),
    description: z.string().trim().min(3, 'Tulis keterangan, minimal 3 huruf').max(120, 'Maksimal 120 karakter'),
    amount: rupiahSchema.catch(0).pipe(z.number().positive('Isi nominal dalam rupiah')),
    date: z.iso.date('Pilih tanggal'),
    attachmentPath: z.string().min(1).max(200).optional(),
    idempotencyKey: z.uuid(),
  })
  .refine((entry) => allowed[entry.type].includes(entry.category), { path: ['category'], message: 'Pilih kategori' });

export const monthSchema = periodSchema;

export type CashEntry = {
  id: string;
  type: LedgerType;
  category: string;
  description: string;
  /** Negative on a reversal entry. */
  amount: number;
  date: string;
  reason: string | null;
  isReversal: boolean;
  reversed: boolean;
  hasAttachment: boolean;
  paymentId: string | null;
  house: { block: string; number: string } | null;
  periods: string[];
  /** Sent to admins only. */
  recordedBy?: string;
};

export type CashMonth = {
  balance: number;
  startBalance: number;
  income: number;
  expense: number;
  hasOpening: boolean;
  entries: CashEntry[];
};

/** What an entry does to the balance. */
export const cashDelta = (entry: Pick<CashEntry, 'type' | 'amount'>) =>
  entry.type === 'EXPENSE' ? -entry.amount : entry.amount;
