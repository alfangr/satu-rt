'use client';

import { billTitle, type PaymentMethod, type PaymentSummary } from '@satu-rt/shared';
import { buttonClass, EmptyState, ErrorState, List, ListItem, ListSkeleton, Money, StatusBadge, useResource } from '@satu-rt/ui';
import Link from 'next/link';

const methods: Record<PaymentMethod, string> = { QRIS: 'QRIS', TRANSFER: 'Transfer', CASH: 'Tunai' };
const sentAt = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
});

/** Every payment of this house, newest first, with what happened to it. */
export function PaymentHistory() {
  const { data, failed, reload } = useResource<{ payments: PaymentSummary[] }>('/payments');
  if (failed) return <ErrorState onRetry={reload} />;
  if (!data) return <ListSkeleton rows={3} />;
  if (data.payments.length === 0) {
    return <EmptyState title="Belum ada pembayaran" description="Pembayaran yang Anda kirim muncul di sini." />;
  }
  return (
    <List label="Riwayat pembayaran">
      {data.payments.map((payment, index) => (
        <ListItem
          key={payment.id}
          title={payment.months.map(billTitle).join(', ')}
          description={
            <>
              <span className="block">{sentAt.format(new Date(payment.createdAt))}</span>
              <span className="block">
                <Money amount={payment.total} />, {methods[payment.method]}
              </span>
              {payment.status === 'REJECTED' && <span className="block text-overdue">Alasan: {payment.rejectReason}</span>}
              {/* Only the latest one: an older rejection has been followed by another payment. */}
              {index === 0 && payment.status === 'REJECTED' && (
                <Link href="/pay" className={`${buttonClass({ variant: 'secondary' })} my-2`}>
                  Unggah ulang
                </Link>
              )}
              {payment.receipt && (
                <a
                  href={`/api/receipts/${payment.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center font-semibold text-primary underline"
                >
                  Lihat kuitansi
                </a>
              )}
            </>
          }
          trailing={<StatusBadge status={payment.status} />}
        />
      ))}
    </List>
  );
}
