'use client';

import { displayStatus, type Bill, billTitle } from '@satu-rt/shared';
import { EmptyState, ErrorState, List, ListItem, ListSkeleton, Money, StatusBadge, useResource } from '@satu-rt/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { PaymentHistory } from '@/components/payment-history';

const tabs = [
  { id: 'bills', label: 'Tagihan' },
  { id: 'history', label: 'Riwayat pembayaran' },
] as const;

/** The open tab is in the address, so other screens can link to the history. */
function Bills() {
  const router = useRouter();
  const tab = useSearchParams().get('tab') === 'history' ? 'history' : 'bills';
  const { data, failed, reload } = useResource<{ bills: Bill[] }>('/bills');
  const years = [...new Set(data?.bills.map((bill) => bill.period.slice(0, 4)))];

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Tagihan</h1>
      <div className="grid grid-cols-2 border-b border-line">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => router.replace(id === 'history' ? '/bills?tab=history' : '/bills', { scroll: false })}
            className={`-mb-px min-h-12 cursor-pointer border-b-2 focus-visible:outline-2 focus-visible:outline-primary ${
              tab === id ? 'border-primary font-bold text-primary' : 'border-transparent text-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'history' && <PaymentHistory />}
      {tab === 'bills' && (
        <>
          {failed && <ErrorState onRetry={reload} />}
          {!data && !failed && <ListSkeleton rows={4} />}
          {data?.bills.length === 0 && (
            <EmptyState title="Belum ada tagihan" description="Tagihan baru terbit tiap tanggal 1." />
          )}
          {years.map((year) => (
            <section key={year} className="flex flex-col gap-2">
              <h2 className="text-xl font-bold">{year}</h2>
              <List label={`Tagihan ${year}`}>
                {data?.bills
                  .filter((bill) => bill.period.startsWith(year))
                  .map((bill) => (
                    <ListItem
                      key={bill.id}
                      title={billTitle(bill)}
                      description={<Money amount={bill.amount} />}
                      trailing={<StatusBadge status={displayStatus(bill)} />}
                    />
                  ))}
              </List>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

export default function BillsPage() {
  return (
    <Suspense fallback={<ListSkeleton rows={4} />}>
      <Bills />
    </Suspense>
  );
}
