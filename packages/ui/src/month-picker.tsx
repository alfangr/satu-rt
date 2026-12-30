'use client';

import { billTitle, isOverdue, type PayableMonth } from '@satu-rt/shared';
import { useState } from 'react';
import { Button } from './button';
import { Money } from './money';
import { StatusBadge } from './status-badge';

/** Months are paid oldest first, so ticking one selects everything before it. */
export function MonthPicker({
  months,
  count,
  onChange,
}: {
  months: PayableMonth[];
  count: number;
  onChange: (count: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  // Billed and chosen months, plus two more. The rest is one tap away.
  const shown = Math.max(count, months.filter((month) => month.billed).length) + 2;
  const visible = expanded ? months : months.slice(0, shown);
  const overdue = (month: PayableMonth) => month.billed && isOverdue(month.dueDate);
  return (
    <div className="flex flex-col gap-2">
      <ul className="divide-y divide-line border-y border-line">
        {visible.map((month, index) => (
          <li key={`${month.period} ${month.kind}`}>
            <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
              <input
                type="checkbox"
                className="size-6 shrink-0 accent-primary"
                checked={index < count}
                onChange={() => onChange(index < count ? index : index + 1)}
              />
              <span className="flex-1">
                <span className="block font-semibold">{billTitle(month)}</span>
                {overdue(month) && <StatusBadge status="OVERDUE" />}
              </span>
              <Money amount={month.amount} />
            </label>
          </li>
        ))}
      </ul>
      {visible.length < months.length && (
        <Button variant="ghost" onClick={() => setExpanded(true)}>
          Tampilkan bulan lainnya
        </Button>
      )}
    </div>
  );
}
