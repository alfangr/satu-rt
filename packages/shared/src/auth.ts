import { z } from 'zod';

/** Normalizes a phone number to 62xxxxxxxxxx. */
export function normalizePhone(input: string): string {
  const digits = input.replace(/[\s\-().+]/g, '');
  return digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
}

export const phoneSchema = z
  .string()
  .transform(normalizePhone)
  .pipe(z.string().regex(/^628\d{7,11}$/, 'Nomor HP tidak valid'));

export const pinSchema = z.string().regex(/^\d{6}$/, 'PIN harus 6 angka');
