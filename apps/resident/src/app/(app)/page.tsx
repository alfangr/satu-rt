'use client';

import { displayStatus, formatPeriod, type Bill, type CashMonth } from '@satu-rt/shared';
import {
  buttonClass, ErrorState, List, ListItem, ListSkeleton, Money, Skeleton, StatusBadge, SuccessState, useResource,
} from '@satu-rt/ui';
import Link from 'next/link';
import { RejectionNotice } from '../../components/rejection-notice';
import { useSessionUser } from '../../components/session';

export default function HomePage() {
  const user = useSessionUser();
  const { data, failed, reload } = useResource<{ bills: Bill[] }>('/bills');
  const cash = useResource<CashMonth>('/cash');
  // Oldest first: that is the order they are paid in.
  const due = data?.bills.filter((bill) => bill.status === 'UNPAID').reverse() ?? [];
  const waiting = data?.bills.filter((bill) => bill.status === 'PENDING').reverse() ?? [];
  const overdue = due.filter((bill) => displayStatus(bill) === 'OVERDUE').length;
  const open = [...due, ...waiting];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">SatuRT</h1>
        <p className="text-muted">
          {user.house ? `Blok ${user.house.block} No. ${user.house.number}` : 'Belum terhubung ke rumah'}
        </p>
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
        <section className="flex flex-col gap-1">
          <p className="text-muted">Harus dibayar</p>
          <Money amount={due.reduce((sum, bill) => sum + bill.amount, 0)} className="text-3xl font-bold" />
          <p>{`${due.length} bulan${overdue ? ` · ${overdue} menunggak` : ''}`}</p>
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
              title={formatPeriod(bill.period)}
              description={<Money amount={bill.amount} />}
              trailing={<StatusBadge status={displayStatus(bill)} />}
            />
          ))}
        </List>
      )}
      {cash.data && (
        <Link href="/cash" className="flex min-h-14 items-center justify-between gap-3 border-y border-line">
          <span className="font-semibold">Saldo kas RT</span>
          <Money amount={cash.data.balance} className="font-bold" />
        </Link>
      )}
    </div>
  );
}
