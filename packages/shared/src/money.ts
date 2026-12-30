import { z } from 'zod';

/** Whole rupiah. The upper bound matches the PostgreSQL integer column. */
export const rupiahSchema = z.number().int().positive().max(2_147_483_647);

/** Dots between groups of three digits, the Indonesian way. */
export const groupDigits = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export function formatRupiah(amount: number): string {
  return `${amount < 0 ? '-' : ''}Rp${groupDigits(Math.abs(amount).toString())}`;
}
