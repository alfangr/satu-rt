'use client';

import type { House } from '@satu-rt/shared';
import { Input } from '@satu-rt/ui';
import { useId, useState } from 'react';
import { houseLabel } from './arrears';

const row = 'flex min-h-12 cursor-pointer items-center gap-3 px-3';
const box = 'size-6 shrink-0 accent-primary';

/** Several houses at once. "Pilih semua" covers what the search shows. */
export function HousePicker({
  houses,
  selected,
  onChange,
  error,
}: {
  houses: House[];
  selected: string[];
  onChange: (ids: string[]) => void;
  error?: string;
}) {
  const [query, setQuery] = useState('');
  const errorId = useId();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = houses.filter((house) => words.every((word) => houseLabel(house).toLowerCase().includes(word)));
  const chosen = new Set(selected);
  const all = shown.length > 0 && shown.every((house) => chosen.has(house.id));

  function toggle(ids: string[], on: boolean) {
    for (const id of ids) if (on) chosen.add(id);
    else chosen.delete(id);
    onChange([...chosen]);
  }

  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-1 font-semibold">Rumah ({selected.length} dipilih)</legend>
      <Input label="Cari rumah" value={query} autoComplete="off" onChange={(event) => setQuery(event.target.value)} />
      <div className="max-h-56 overflow-y-auto rounded-control border border-control">
        <label className={`${row} border-b border-line font-semibold`}>
          <input type="checkbox" className={box} checked={all} onChange={() => toggle(shown.map((house) => house.id), !all)} />
          Pilih semua ({shown.length})
        </label>
        <ul>
          {shown.map((house) => (
            <li key={house.id}>
              <label className={row}>
                <input
                  type="checkbox"
                  className={box}
                  checked={chosen.has(house.id)}
                  onChange={() => toggle([house.id], !chosen.has(house.id))}
                />
                {houseLabel(house)}
              </label>
            </li>
          ))}
        </ul>
      </div>
      {error && (
        <p id={errorId} className="text-overdue">
          {error}
        </p>
      )}
    </fieldset>
  );
}
