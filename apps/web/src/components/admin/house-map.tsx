import type { AdminBill, House } from '@satu-rt/shared';
import { clsx } from 'clsx';
import Link from 'next/link';
import { marks } from './layout-parts';
import { byBlock, houseState } from './status';

/** The neighbourhood at a glance: one tile per house, grouped by block. */
export function HouseMap({ houses, overdue, month }: { houses: House[]; overdue: AdminBill[]; month: AdminBill[] }) {
  return (
    <div className="flex flex-col gap-4">
      {byBlock(houses.filter((house) => house.isActive)).map(([block, list]) => (
        <div key={block} className="flex flex-col gap-2">
          <h3 className="font-semibold">Blok {block}</h3>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2">
            {list.map((house) => {
              const { status, overdueCount } = houseState(house.id, overdue, month);
              const mark = status === 'NONE' ? undefined : marks[status];
              return (
                <li key={house.id}>
                  <Link
                    href={`/admin/residents/${house.id}`}
                    className={clsx(
                      'flex h-full min-h-18 flex-col justify-between gap-1 rounded-control p-2 transition-transform active:scale-[0.98]',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                      mark?.className ?? 'border border-line text-muted',
                    )}
                  >
                    <span className="flex items-center justify-between gap-1">
                      <span className="text-xl font-bold text-text">{house.number}</span>
                      {mark && <mark.Icon aria-hidden className="size-5" />}
                    </span>
                    <span>{status === 'OVERDUE' ? `Tunggak ${overdueCount} bln` : (mark?.label ?? 'Belum terbit')}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
