import {
  addMonths, cashDelta, categoryLabel, currentPeriod, formatPeriod, formatRupiah, type CashEntry,
} from '@satu-rt/shared';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';

/** This month and the two years before it. */
export const cashMonthOptions = () =>
  Array.from({ length: 24 }, (_, index) => addMonths(currentPeriod(), -index)).map((value) => ({
    value,
    label: formatPeriod(value),
  }));

const day = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const formatDay = (date: string) => day.format(new Date(`${date}T00:00:00Z`));

/** Dues show the house number and months; other entries show what the admin typed. */
export function entryTitle(entry: CashEntry): string {
  const title =
    entry.category === 'DUES'
      ? `Iuran ${entry.house ? `${entry.house.block}-${entry.house.number}` : ''}`.trim()
      : entry.description;
  return entry.isReversal ? `Pembatalan: ${title}` : title;
}

export function entryNote(entry: CashEntry): string {
  if (entry.isReversal) return `Alasan: ${entry.reason}`;
  if (entry.category === 'DUES') return [...new Set(entry.periods)].map(formatPeriod).join(', ');
  return categoryLabel(entry.category);
}

export const signedRupiah = (value: number) => `${value < 0 ? '-' : '+'}${formatRupiah(Math.abs(value))}`;

/** The cash book as a list, for phones and the resident app. */
export function CashList({ entries, actions }: { entries: CashEntry[]; actions?: (entry: CashEntry) => ReactNode }) {
  return (
    <ul aria-label="Transaksi kas" className="divide-y divide-line border-y border-line">
      {entries.map((entry) => (
        <li key={entry.id} className="flex flex-col gap-1 py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={clsx('font-semibold break-words', entry.reversed && 'line-through')}>{entryTitle(entry)}</p>
              <p className="text-muted">{entryNote(entry)}</p>
              <p className="text-muted">
                {formatDay(entry.date)}
                {entry.reversed && ', dibatalkan'}
              </p>
            </div>
            <span className={clsx('shrink-0 font-bold tabular-nums', entry.reversed && 'line-through')}>
              {signedRupiah(cashDelta(entry))}
            </span>
          </div>
          {actions?.(entry)}
        </li>
      ))}
    </ul>
  );
}
