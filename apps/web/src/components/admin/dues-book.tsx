import { displayStatus, formatPeriod, type AdminBill, type House } from '@satu-rt/shared';
import { clsx } from 'clsx';
import Link from 'next/link';
import { marks } from './layout-parts';
import { byBlock, worstBill } from './status';

const shortMonth = new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' });
const months = Array.from({ length: 12 }, (_, index) => ({
  key: String(index + 1).padStart(2, '0'),
  label: shortMonth.format(Date.UTC(2000, index, 1)),
}));

/** The RT dues book: one row per house, one stamp per month. */
export function DuesBook({ year, houses, bills }: { year: string; houses: House[]; bills: AdminBill[] }) {
  const byCell = new Map<string, AdminBill[]>();
  for (const bill of bills) {
    const cell = `${bill.house.id} ${bill.period}`;
    byCell.set(cell, [...(byCell.get(cell) ?? []), bill]);
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Buku iuran {year}</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="py-2 pr-3 font-semibold">
              Rumah
            </th>
            {months.map((month) => (
              <th key={month.key} scope="col" className="px-0.5 py-2 text-center font-semibold">
                {month.label}
              </th>
            ))}
          </tr>
        </thead>
        {byBlock(houses).map(([block, list]) => (
          <tbody key={block}>
            {list.map((house) => (
              <tr key={house.id} className="border-b border-line">
                <th scope="row" className="pr-3 font-semibold whitespace-nowrap">
                  <Link href={`/admin/residents/${house.id}`} className="flex min-h-12 items-center text-primary underline">
                    {`${house.block}-${house.number}`}
                  </Link>
                </th>
                {months.map((month) => {
                  const period = `${year}-${month.key}`;
                  const bill = worstBill(byCell.get(`${house.id} ${period}`) ?? []);
                  const mark = bill ? marks[displayStatus(bill)] : undefined;
                  const label = `${formatPeriod(period)}: ${mark?.label ?? 'belum ada tagihan'}`;
                  return (
                    <td key={month.key} className="px-0.5 py-1 text-center">
                      <span
                        title={label}
                        className={clsx('inline-flex size-9 items-center justify-center rounded-control', mark?.className)}
                      >
                        {mark && <mark.Icon aria-hidden className="size-5" />}
                        <span className="sr-only">{label}</span>
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
