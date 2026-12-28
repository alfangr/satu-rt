'use client';

import { displayStatus, formatPeriod, type Bill } from '@satu-rt/shared';
import { ErrorState, List, ListItem, ListSkeleton, Money, Skeleton, StatusBadge, SuccessState, useResource } from '@satu-rt/ui';
import { useSessionUser } from '../../components/session';

export default function HomePage() {
  const user = useSessionUser();
  const { data, failed, reload } = useResource<{ bills: Bill[] }>('/bills');
  // Oldest first: that is the order they are paid in.
  const due = data?.bills.filter((bill) => bill.status === 'UNPAID').reverse() ?? [];
  const overdue = due.filter((bill) => displayStatus(bill) === 'OVERDUE').length;
  const pending = data?.bills.filter((bill) => bill.status === 'PENDING').length ?? 0;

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
      {data && due.length === 0 && (
        <SuccessState title={pending ? 'Menunggu verifikasi' : 'Tidak ada tagihan'}>
          <p className="text-muted">
            {pending ? 'Pembayaran Anda sedang diperiksa pengurus.' : 'Tagihan baru terbit tiap tanggal 1.'}
          </p>
        </SuccessState>
      )}
      {data && due.length > 0 && (
        <>
          <section>
            <p className="text-muted">Harus dibayar</p>
            <Money amount={due.reduce((sum, bill) => sum + bill.amount, 0)} className="text-3xl font-bold" />
            <p>{`${due.length} bulan${overdue ? ` · ${overdue} menunggak` : ''}`}</p>
          </section>
          <List label="Tagihan belum dibayar">
            {due.map((bill) => (
              <ListItem
                key={bill.id}
                title={formatPeriod(bill.period)}
                description={<Money amount={bill.amount} />}
                trailing={<StatusBadge status={displayStatus(bill)} />}
              />
            ))}
          </List>
        </>
      )}
    </div>
  );
}
