import { z } from 'zod';
import type { BillKind } from './billing.js';

export const MAX_PROOF_BYTES = 5 * 1024 * 1024;
export const imageTypes = ['image/jpeg', 'image/png'] as const;

export const uploadSchema = z.object({ contentType: z.enum(imageTypes) });

const selection = {
  /** How many of the oldest payable months are being paid. */
  count: z.number().int().min(1).max(120),
  /** The total the payer saw. The database refuses if it no longer matches. */
  expectedTotal: z.number().int().positive(),
  /** Repeating a request with the same key creates nothing new. */
  idempotencyKey: z.uuid(),
};

export const submitPaymentSchema = z.object({
  ...selection,
  method: z.enum(['QRIS', 'TRANSFER']),
  proofPath: z.string().min(1).max(200),
});

export const cashPaymentSchema = z.object({ ...selection, houseId: z.uuid() });

export const rejectSchema = z.object({
  reason: z.string().trim().min(3, 'Tulis alasan penolakan').max(200, 'Maksimal 200 karakter'),
});

export const qrisSchema = z.object({ path: z.string().min(1).max(200) });

export type PaymentMethod = 'QRIS' | 'TRANSFER' | 'CASH';
export type PaymentStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'VOIDED';
export type PayableMonth = { kind: BillKind; period: string; amount: number; dueDate: string; billed: boolean };
export type PaymentSummary = {
  id: string;
  method: PaymentMethod;
  total: number;
  status: PaymentStatus;
  rejectReason: string | null;
  createdAt: string;
  months: { kind: BillKind; period: string; amount: number }[];
  receipt: { number: string; voided: boolean } | null;
};
export type AdminPayment = PaymentSummary & {
  house: { id: string; block: string; number: string };
  payerName: string;
};
export type PaymentOptions = {
  months: PayableMonth[];
  bank: { name: string; account: string; holder: string | null } | null;
  qrisUrl: string | null;
};
