import { describe, expect, it } from 'vitest';
import { houseSchema, residentSchema, settingsSchema } from './admin.js';

describe('admin input', () => {
  it('normalizes block, number and phone', () => {
    expect(houseSchema.parse({ block: ' a ', number: '12b', isActive: true })).toMatchObject({ block: 'A', number: '12B' });
    expect(residentSchema.parse({ name: ' Sample ', phone: '0812-0000-0009', role: 'RESIDENT', isActive: true }))
      .toMatchObject({ name: 'Sample', phone: '6281200000009' });
  });

  it('rejects a zero or fractional fee and a due day past 28', () => {
    const base = { rtName: 'RT', feeAmount: 75000, dueDay: 10, bankName: '', bankAccount: '', bankHolder: '' };
    expect(settingsSchema.parse(base).bankName).toBeNull();
    for (const bad of [{ feeAmount: 0 }, { feeAmount: 10.5 }, { dueDay: 29 }, { dueDay: Number.NaN }]) {
      expect(settingsSchema.safeParse({ ...base, ...bad }).success).toBe(false);
    }
  });
});
