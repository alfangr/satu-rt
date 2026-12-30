import { displayStatus, formatPeriod, type AdminBill } from '@satu-rt/shared';
import { clsx } from 'clsx';
import { marks } from './layout-parts';
import { worstBill } from './status';

const shortMonth = new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' });

/** One house's page in the dues book. Fits a phone. */
export function DuesStrip({ year, bills }: { year: string; bills: AdminBill[] }) {
  return (
    <ol className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
      {Array.from({ length: 12 }, (_, index) => {
        const period = `${year}-${String(index + 1).padStart(2, '0')}`;
        const bill = worstBill(bills.filter((item) => item.period === period));
        const mark = bill ? marks[displayStatus(bill)] : undefined;
        return (
          <li
            key={period}
            title={formatPeriod(period)}
            className={clsx('flex flex-col gap-1 rounded-control p-2', mark?.className ?? 'border border-line text-muted')}
          >
            <span className="flex items-center justify-between font-bold text-text">
              {shortMonth.format(Date.UTC(2000, index, 1))}
              {mark && <mark.Icon aria-hidden className={clsx('size-5', mark.className.split(' ').at(-1))} />}
            </span>
            <span>{mark ? (mark.label === 'Belum dibayar' ? 'Belum' : mark.label) : 'Tidak ada'}</span>
          </li>
        );
      })}
    </ol>
  );
}
