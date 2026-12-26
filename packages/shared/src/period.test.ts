import { describe, expect, it } from 'vitest';
import { addMonths, currentPeriod, dueDateFor, isOverdue } from './period.js';

describe('billing period', () => {
  it('rolls over at midnight Jakarta time, not UTC', () => {
    expect(currentPeriod(new Date('2026-12-31T16:59:59Z'))).toBe('2026-12');
    expect(currentPeriod(new Date('2026-12-31T17:00:00Z'))).toBe('2027-01');
  });

  it('adds months across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-12', 12)).toBe('2027-12');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
  });

  it('is overdue from the day after the due date', () => {
    const due = dueDateFor('2026-12', 10);
    expect(isOverdue(due, new Date('2026-12-10T16:59:59Z'))).toBe(false);
    expect(isOverdue(due, new Date('2026-12-10T17:00:00Z'))).toBe(true);
  });
});
