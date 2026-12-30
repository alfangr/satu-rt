import { describe, expect, it } from 'vitest';
import { displayStatus, newBillsSchema, formatPeriod } from './billing.js';

describe('bill status', () => {
  const bill = { status: 'UNPAID' as const, dueDate: '2026-12-10' };

  it('becomes overdue only after the due date in Jakarta', () => {
    expect(displayStatus(bill, new Date('2026-12-10T16:59:59Z'))).toBe('UNPAID');
    expect(displayStatus(bill, new Date('2026-12-10T17:00:00Z'))).toBe('OVERDUE');
  });

  it('never marks pending or paid bills overdue', () => {
    const later = new Date('2027-06-01T00:00:00Z');
    expect(displayStatus({ ...bill, status: 'PENDING' }, later)).toBe('PENDING');
    expect(displayStatus({ ...bill, status: 'PAID' }, later)).toBe('PAID');
  });
});

describe('arrears input', () => {
  it('validates period and amount and formats the month', () => {
    const base = { houseIds: ['6f9c1c52-2d1a-4a0e-9b0b-1d2f3a4b5c6d'], kind: 'DUES', periods: ['2026-01'], amount: 75000 };
    expect(newBillsSchema.safeParse(base).success).toBe(true);
    expect(newBillsSchema.safeParse({ ...base, periods: ['2026-13'] }).success).toBe(false);
    expect(newBillsSchema.safeParse({ ...base, amount: 0 }).success).toBe(false);
    expect(formatPeriod('2026-11')).toBe('November 2026');
  });
});
