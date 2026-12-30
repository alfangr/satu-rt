'use client';

import { formatPeriod } from '@satu-rt/shared';
import { useId } from 'react';

/** Several months at once, in the order given. */
export function MonthsPicker({
  options,
  selected,
  onChange,
  error,
}: {
  options: string[];
  selected: string[];
  onChange: (periods: string[]) => void;
  error?: string;
}) {
  const errorId = useId();
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-1 font-semibold">Bulan tagihan ({selected.length} dipilih)</legend>
      <ul className="max-h-48 overflow-y-auto rounded-control border border-control">
        {options.map((period) => {
          const checked = selected.includes(period);
          return (
            <li key={period}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3">
                <input
                  type="checkbox"
                  className="size-6 shrink-0 accent-primary"
                  checked={checked}
                  onChange={() => onChange(checked ? selected.filter((item) => item !== period) : [...selected, period].sort())}
                />
                {formatPeriod(period)}
              </label>
            </li>
          );
        })}
      </ul>
      {error && (
        <p id={errorId} className="text-overdue">
          {error}
        </p>
      )}
    </fieldset>
  );
}
