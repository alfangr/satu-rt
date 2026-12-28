'use client';

import { currentPeriod, formatPeriod, type CashMonth } from '@satu-rt/shared';
import {
  CashList, cashMonthOptions, EmptyState, ErrorState, ListSkeleton, Money, Select, useResource,
} from '@satu-rt/ui';
import { useState } from 'react';

export default function CashPage() {
  const [month, setMonth] = useState(currentPeriod());
  const { data, failed, reload } = useResource<CashMonth>(`/cash?month=${month}`);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Kas RT</h1>
      {failed && <ErrorState onRetry={reload} />}
      {!data && !failed && <ListSkeleton rows={4} />}
      {data && (
        <p>
          <span className="block text-muted">Saldo sekarang</span>
          <Money amount={data.balance} className="text-3xl font-bold" />
        </p>
      )}
      <Select label="Bulan" value={month} options={cashMonthOptions()} onChange={(e) => setMonth(e.target.value)} />
      {data && (
        <>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3">
            <dt>Masuk</dt>
            <dd className="text-right"><Money amount={data.income} /></dd>
            <dt>Keluar</dt>
            <dd className="text-right"><Money amount={data.expense} /></dd>
          </dl>
          {data.entries.length === 0 ? (
            <EmptyState title="Belum ada transaksi" description={`Tidak ada catatan kas di ${formatPeriod(month)}.`} />
          ) : (
            <CashList
              entries={[...data.entries].reverse()}
              actions={(entry) =>
                entry.hasAttachment && (
                  <a
                    href={`/api/cash/entries/${entry.id}/attachment`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline"
                  >
                    Lihat nota
                  </a>
                )
              }
            />
          )}
        </>
      )}
    </div>
  );
}
