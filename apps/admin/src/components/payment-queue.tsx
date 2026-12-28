'use client';

import type { AdminPayment } from '@satu-rt/shared';
import { EmptyState, ErrorState, List, ListItem, ListSkeleton, Money, useResource } from '@satu-rt/ui';
import { useState } from 'react';
import { houseLabel } from './arrears';
import { useIsWide } from './use-is-wide';
import { methodLabel, monthList, PaymentDetail, PaymentReview } from './payment-review';

/**
 * Payments waiting for an admin, oldest first. With `split`, desktop shows the
 * proof beside the queue; otherwise it opens in a dialog.
 */
export function PaymentQueue({ split = false, onProcessed }: { split?: boolean; onProcessed?: () => void }) {
  const { data, failed, reload } = useResource<AdminPayment[]>('/admin/payments');
  const [selected, setSelected] = useState<string>();
  const wide = useIsWide();
  const beside = split && wide;

  if (failed) return <ErrorState onRetry={reload} />;
  if (!data) return <ListSkeleton rows={2} />;

  // Side by side, the oldest payment opens on its own.
  const current = data.find((payment) => payment.id === selected) ?? (beside ? data[0] : undefined);
  const processed = () => {
    setSelected(undefined);
    void reload();
    onProcessed?.();
  };

  return (
    <>
      {data.length === 0 && (
        <EmptyState title="Tidak ada antrean" description="Bukti bayar dari warga akan muncul di sini." />
      )}
      <div className={beside && data.length > 0 ? 'grid items-start gap-4 lg:grid-cols-[20rem_1fr]' : undefined}>
        {/* Stays mounted so an approved row can animate out. */}
        <List label="Menunggu verifikasi">
          {data.map((payment) => (
            <ListItem
              key={payment.id}
              title={
                <span className={beside && payment.id === current?.id ? 'text-primary underline underline-offset-4' : undefined}>
                  {houseLabel(payment.house)}
                </span>
              }
              description={monthList(payment)}
              trailing={
                <>
                  <Money amount={payment.total} className="block font-bold" />
                  <span className="text-muted">{methodLabel[payment.method]}</span>
                </>
              }
              onClick={() => setSelected(payment.id)}
            />
          ))}
        </List>
        {beside && current && (
          <section className="rounded-sheet border border-line bg-surface p-5">
            <PaymentDetail key={current.id} id={current.id} heading onProcessed={processed} />
          </section>
        )}
      </div>
      {!beside && current && (
        <PaymentReview
          key={current.id}
          id={current.id}
          title={houseLabel(current.house)}
          onClose={() => setSelected(undefined)}
          onProcessed={processed}
        />
      )}
    </>
  );
}
