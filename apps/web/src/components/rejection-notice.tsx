'use client';

import { type PaymentSummary } from '@satu-rt/shared';
import { useResource } from '@satu-rt/ui';
import { ChevronRight, CircleX } from 'lucide-react';
import Link from 'next/link';

/** Shown while the latest payment is rejected. The reason and the way to retry are in the history. */
export function RejectionNotice() {
  const { data } = useResource<{ payments: PaymentSummary[] }>('/payments');
  if (data?.payments[0]?.status !== 'REJECTED') return null;
  return (
    <Link
      href="/bills?tab=history"
      className="flex min-h-16 items-center gap-3 rounded-sheet bg-overdue-bg px-4 py-3 focus-visible:outline-2 focus-visible:outline-primary"
    >
      <CircleX aria-hidden className="size-6 shrink-0 text-overdue" />
      <span className="flex-1">
        <span className="block font-bold text-overdue">Bukti bayar ditolak</span>
        <span className="block">Lihat alasannya</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-overdue" />
    </Link>
  );
}
