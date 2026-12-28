import { describe, expect, it } from 'vitest';
import { cashDelta, cashEntrySchema } from './cash.js';

const entry = {
  type: 'EXPENSE' as const,
  category: 'CLEANING',
  description: 'Sapu',
  amount: 1000,
  date: '2026-12-29',
  idempotencyKey: '6f9c1c52-2d1a-4a0e-9b0b-1d2f3a4b5c6d',
};

describe('cash entries', () => {
  it('accepts only the categories of its type, and never DUES by hand', () => {
    expect(cashEntrySchema.safeParse(entry).success).toBe(true);
    expect(cashEntrySchema.safeParse({ ...entry, category: 'DONATION' }).success).toBe(false);
    expect(cashEntrySchema.safeParse({ ...entry, type: 'INCOME', category: 'DUES' }).success).toBe(false);
  });

  it('refuses zero, fractions and bad dates', () => {
    for (const bad of [{ amount: 0 }, { amount: 1.5 }, { date: '2026-13-01' }]) {
      expect(cashEntrySchema.safeParse({ ...entry, ...bad }).success).toBe(false);
    }
  });

  it('subtracts expenses and adds everything back on reversal', () => {
    expect(cashDelta({ type: 'EXPENSE', amount: 100 })).toBe(-100);
    expect(cashDelta({ type: 'EXPENSE', amount: -100 })).toBe(100);
    expect(cashDelta({ type: 'INCOME', amount: -100 })).toBe(-100);
  });
});
