'use client';

import { formatPeriod, type PaymentSummary } from '@satu-rt/shared';
import { buttonClass, useResource } from '@satu-rt/ui';
import Link from 'next/link';

/** Shown while the latest payment is rejected. */
export function RejectionNotice() {
  const { data } = useResource<{ payments: PaymentSummary[] }>('/payments');
  const latest = data?.payments[0];
  if (latest?.status !== 'REJECTED') return null;
  return (
    <div className="flex flex-col items-start gap-2 rounded-control bg-overdue-bg p-3">
      <p className="font-bold text-overdue">Bukti bayar ditolak</p>
      <p>
        {latest.months.map((month) => formatPeriod(month.period)).join(', ')}. Alasan: {latest.rejectReason}
      </p>
      <Link href="/pay" className={buttonClass({ variant: 'secondary' })}>
        Unggah ulang
      </Link>
    </div>
  );
}
