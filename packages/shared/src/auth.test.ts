import { describe, expect, it } from 'vitest';
import { phoneSchema, pinSchema } from './auth.js';
import { formatRupiah, rupiahSchema } from './money.js';

describe('phone number and PIN', () => {
  it('normalizes phone number formats', () => {
    for (const input of ['0812-3456-7890', '+62 812 3456 7890', '6281234567890']) {
      expect(phoneSchema.parse(input)).toBe('6281234567890');
    }
  });

  it('rejects invalid phone numbers and PINs', () => {
    expect(phoneSchema.safeParse('12345').success).toBe(false);
    expect(pinSchema.safeParse('12345').success).toBe(false);
    expect(pinSchema.safeParse('12345a').success).toBe(false);
  });
});

describe('rupiah', () => {
  it('formats amounts and rejects fractions', () => {
    expect(formatRupiah(1500000)).toBe('Rp1.500.000');
    expect(formatRupiah(-50000)).toBe('-Rp50.000');
    expect(rupiahSchema.safeParse(1000.5).success).toBe(false);
  });
});
