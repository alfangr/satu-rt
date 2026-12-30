import { displayStatus, type AdminBill } from '@satu-rt/shared';
import { Money } from '@satu-rt/ui';
import { clsx } from 'clsx';
import { worstBill } from './status';

const parts = [
  { id: 'PAID', label: 'Lunas', bar: 'bg-paid' },
  { id: 'PENDING', label: 'Menunggu', bar: 'bg-pending' },
  { id: 'OVERDUE', label: 'Menunggak', bar: 'bg-overdue' },
  { id: 'UNPAID', label: 'Belum dibayar', bar: 'bg-control' },
] as const;

/** How far this month's collection has come, by rupiah and by house. */
export function MonthSummary({ bills }: { bills: AdminBill[] }) {
  const sum = (list: AdminBill[]) => list.reduce((total, bill) => total + bill.amount, 0);
  // Rupiah counts every bill. A house is counted once, under what needs attention first.
  const houses = [...new Set(bills.map((bill) => bill.house.id))].map((id) => worstBill(bills.filter((bill) => bill.house.id === id))!);
  const groups = parts.map((part) => ({
    ...part,
    bills: bills.filter((bill) => displayStatus(bill) === part.id),
    houses: houses.filter((bill) => displayStatus(bill) === part.id).length,
  }));
  const total = sum(bills);
  const paid = sum(groups[0]!.bills);
  return (
    <div className="flex flex-col gap-3">
      <p>
        <Money amount={paid} className="block text-3xl font-bold" />
        <span className="text-muted">
          terkumpul dari <Money amount={total} />
        </span>
      </p>
      <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-line">
        {groups
          .filter((group) => group.bills.length > 0)
          .map((group) => (
            <span key={group.id} className={group.bar} style={{ flexGrow: sum(group.bills) }} />
          ))}
      </div>
      <ul className="divide-y divide-line">
        {groups
          .filter((group) => group.bills.length > 0)
          .map((group) => (
            <li key={group.id} className="flex items-center justify-between gap-3 py-2">
              <span className="flex items-center gap-2">
                <span aria-hidden className={clsx('size-3 rounded-full', group.bar)} />
                {group.label}
              </span>
              <span className="font-semibold tabular-nums">{group.houses} rumah</span>
            </li>
          ))}
      </ul>
    </div>
  );
}
