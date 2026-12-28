'use client';

import { formatPeriod, type PaymentSummary } from '@satu-rt/shared';
import { List, ListItem, Money, useResource } from '@satu-rt/ui';

/** Receipts of this house, newest first. */
export function PaymentHistory() {
  const { data } = useResource<{ payments: PaymentSummary[] }>('/payments');
  const issued = data?.payments.filter((payment) => payment.receipt) ?? [];
  if (issued.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl font-bold">Kuitansi</h2>
      <List label="Kuitansi">
        {issued.map((payment) => (
          <ListItem
            key={payment.id}
            title={payment.months.map((month) => formatPeriod(month.period)).join(', ')}
            description={
              <>
                <Money amount={payment.total} />
                {payment.receipt!.voided && ', dibatalkan'}
              </>
            }
            trailing={
              <a
                href={`/api/receipts/${payment.id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center font-semibold text-primary underline"
              >
                Lihat kuitansi
              </a>
            }
          />
        ))}
      </List>
    </section>
  );
}
