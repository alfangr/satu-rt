import { z } from 'zod';

/** Whole rupiah. The upper bound matches the PostgreSQL integer column. */
export const rupiahSchema = z.number().int().positive().max(2_147_483_647);

export function formatRupiah(amount: number): string {
  const digits = Math.abs(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${amount < 0 ? '-' : ''}Rp${digits}`;
}
