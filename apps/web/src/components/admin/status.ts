import { displayStatus, type AdminBill, type House } from '@satu-rt/shared';
import type { DisplayStatus } from '@satu-rt/ui';

export type HouseState = { status: DisplayStatus | 'NONE'; overdueCount: number };

const urgency = ['OVERDUE', 'UNPAID', 'PENDING', 'PAID'] as const;

/** A month can hold dues and an extra charge: the one that needs attention stands for both. */
export function worstBill<T extends AdminBill>(bills: T[], now = new Date()): T | undefined {
  const rank = (bill: T) => urgency.indexOf(displayStatus(bill, now));
  return [...bills].sort((a, b) => rank(a) - rank(b))[0];
}

/** What matters most about a house: old debt first, then this month's bill. */
export function houseState(houseId: string, overdue: AdminBill[], month: AdminBill[], now = new Date()): HouseState {
  const overdueCount = overdue.filter((bill) => bill.house.id === houseId).length;
  if (overdueCount > 0) return { status: 'OVERDUE', overdueCount };
  const bill = worstBill(month.filter((item) => item.house.id === houseId), now);
  return { status: bill ? displayStatus(bill, now) : 'NONE', overdueCount };
}

const collator = new Intl.Collator('id', { numeric: true });

/** Houses in the order people walk past them: by block, then number. */
export function byBlock(houses: House[]): [block: string, houses: House[]][] {
  const blocks = new Map<string, House[]>();
  for (const house of [...houses].sort((a, b) => collator.compare(a.block, b.block) || collator.compare(a.number, b.number))) {
    blocks.set(house.block, [...(blocks.get(house.block) ?? []), house]);
  }
  return [...blocks];
}
