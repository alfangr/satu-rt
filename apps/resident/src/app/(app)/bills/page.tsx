'use client';

import { displayStatus, formatPeriod, type Bill } from '@satu-rt/shared';
import { EmptyState, ErrorState, List, ListItem, ListSkeleton, Money, StatusBadge, useResource } from '@satu-rt/ui';
import { PaymentHistory } from '../../../components/payment-history';
import { RejectionNotice } from '../../../components/rejection-notice';

export default function BillsPage() {
  const { data, failed, reload } = useResource<{ bills: Bill[] }>('/bills');
  const years = [...new Set(data?.bills.map((bill) => bill.period.slice(0, 4)))];

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Tagihan</h1>
      <RejectionNotice />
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
                  title={formatPeriod(bill.period)}
                  description={<Money amount={bill.amount} />}
                  trailing={<StatusBadge status={displayStatus(bill)} />}
                />
              ))}
          </List>
        </section>
      ))}
      <PaymentHistory />
    </div>
  );
}
