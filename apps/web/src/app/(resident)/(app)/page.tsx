'use client';

import { displayStatus, type Bill, type CashMonth, billTitle, monthCount } from '@satu-rt/shared';
import {
  Brand, buttonClass, ErrorState, List, ListItem, ListSkeleton, Money, Scenery, Skeleton, StatusBadge, SuccessState, useResource,
} from '@satu-rt/ui';
import Link from 'next/link';
import { RejectionNotice } from '@/components/rejection-notice';
import { useSessionUser } from '@/components/session';

export default function HomePage() {
  const user = useSessionUser();
  const { data, failed, reload } = useResource<{ bills: Bill[] }>('/bills');
  const cash = useResource<CashMonth>('/cash');
  // Oldest first: that is the order they are paid in.
  const due = data?.bills.filter((bill) => bill.status === 'UNPAID').reverse() ?? [];
  const waiting = data?.bills.filter((bill) => bill.status === 'PENDING').reverse() ?? [];
  const overdue = monthCount(due.filter((bill) => displayStatus(bill) === 'OVERDUE'));
  const open = [...due, ...waiting];

  return (
    <div className="flex flex-col gap-4">
      <div className="relative -mx-4 -mt-4 overflow-hidden rounded-b-card bg-sky">
        <Scenery className="block h-48 w-full" />
        <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-3">
          <h1 className="rounded-full bg-surface py-1.5 pr-4 pl-1.5">
            <Brand />
          </h1>
          <p className="rounded-full bg-surface px-3 py-2 font-semibold">
            {user.house ? `Blok ${user.house.block} No. ${user.house.number}` : 'Belum terhubung ke rumah'}
          </p>
        </div>
      </div>
      {failed && <ErrorState onRetry={reload} />}
      {!data && !failed && (
        <>
          <Skeleton className="h-16 w-2/3" />
          <ListSkeleton rows={2} />
        </>
      )}
      {data && user.house && <RejectionNotice />}
      {data && due.length > 0 && (
        <section className="relative -mt-12 flex flex-col gap-1 rounded-card bg-surface p-5 shadow-layer">
          <p className="text-muted">Harus dibayar</p>
          <Money amount={due.reduce((sum, bill) => sum + bill.amount, 0)} className="text-3xl font-bold" />
          <p>{`${monthCount(due)} bulan${overdue ? ` · ${overdue} menunggak` : ''}`}</p>
          <Link href="/pay" className={buttonClass({ size: 'lg', block: true })}>
            Bayar iuran
          </Link>
        </section>
      )}
      {data && due.length === 0 && (
        <>
          <SuccessState title={waiting.length ? 'Menunggu verifikasi' : 'Tidak ada tagihan'}>
            <p className="text-muted">
              {waiting.length ? 'Pembayaran Anda sedang diperiksa pengurus.' : 'Tagihan baru terbit tiap tanggal 1.'}
            </p>
          </SuccessState>
          {user.house && (
            <Link href="/pay" className={buttonClass({ variant: 'secondary', block: true })}>
              Bayar di muka
            </Link>
          )}
        </>
      )}
      {open.length > 0 && (
        <List label="Tagihan berjalan">
          {open.map((bill) => (
            <ListItem
              key={bill.id}
              title={billTitle(bill)}
              description={<Money amount={bill.amount} />}
              trailing={<StatusBadge status={displayStatus(bill)} />}
            />
          ))}
        </List>
      )}
      {cash.data && (
        <Link href="/cash" className="flex min-h-16 items-center justify-between gap-3 rounded-sheet bg-surface px-4">
          <span className="font-semibold">Saldo kas RT</span>
          <Money amount={cash.data.balance} className="font-bold" />
        </Link>
      )}
    </div>
  );
}
