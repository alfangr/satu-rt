import type { AdminBill } from '@satu-rt/shared';

export type HouseArrears = { house: AdminBill['house']; bills: AdminBill[]; total: number };

export const houseLabel = (house: { block: string; number: string }) => `Blok ${house.block} No. ${house.number}`;

/** Groups overdue bills by house, largest debt first. */
export function groupByHouse(bills: AdminBill[]): HouseArrears[] {
  const groups = new Map<string, HouseArrears>();
  for (const bill of bills) {
    const group = groups.get(bill.house.id) ?? { house: bill.house, bills: [], total: 0 };
    group.bills.push(bill);
    group.total += bill.amount;
    groups.set(bill.house.id, group);
  }
  return [...groups.values()].sort((a, b) => b.total - a.total);
}
