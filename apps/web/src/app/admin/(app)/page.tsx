'use client';

import { currentPeriod, formatPeriod, type AdminBill, type CashMonth, type House, monthCount } from '@satu-rt/shared';
import { Button, buttonClass, EmptyState, ErrorState, List, ListItem, Money, Scenery, Skeleton, useResource, useToast } from '@satu-rt/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { groupByHouse, houseLabel } from '@/components/admin/arrears';
import { CashForm } from '@/components/admin/cash-form';
import { HouseMap } from '@/components/admin/house-map';
import { Legend, Panel } from '@/components/admin/layout-parts';
import { MonthSummary } from '@/components/admin/month-summary';
import { PaymentQueue } from '@/components/admin/payment-queue';

export default function OverviewPage() {
  const router = useRouter();
  const toast = useToast();
  const period = currentPeriod();
  const houses = useResource<House[]>('/admin/houses');
  const overdue = useResource<AdminBill[]>('/admin/bills/overdue');
  const month = useResource<AdminBill[]>(`/admin/bills?period=${period}`);
  const book = useResource<CashMonth>('/cash');
  const [cash, setCash] = useState(false);

  const failed = houses.failed || overdue.failed || month.failed;
  const ready = houses.data && overdue.data && month.data;
  const groups = groupByHouse(overdue.data ?? []);
  const reload = () => {
    void houses.reload();
    void overdue.reload();
    void month.reload();
    void book.reload();
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="relative flex min-h-56 items-start overflow-hidden rounded-card bg-sky p-3 lg:p-5">
        <Scenery className="absolute inset-0 size-full" />
        <div className="relative flex w-full flex-wrap items-center justify-between gap-3 rounded-sheet bg-surface px-4 py-3 sm:w-auto sm:min-w-96">
          <div>
            <h1 className="text-2xl font-bold">Ringkasan</h1>
            <p className="text-muted">{formatPeriod(period)}</p>
          </div>
          <Button onClick={() => setCash(true)}>Catat tunai</Button>
        </div>
      </header>
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_22rem]">
        <Panel title="Menunggu verifikasi">
          <PaymentQueue onProcessed={reload} />
        </Panel>
        <div className="flex flex-col gap-5">
        <Panel title="Saldo kas">
          {book.failed && <ErrorState onRetry={book.reload} />}
          {!book.data && !book.failed && <Skeleton className="h-16" />}
          {book.data && <Money amount={book.data.balance} className="text-3xl font-bold" />}
          {book.data && !book.data.hasOpening && <p className="text-muted">Saldo awal belum diisi.</p>}
          <Link href="/admin/cash" className={buttonClass({ variant: 'secondary' })}>
            Buka buku kas
          </Link>
        </Panel>
        <Panel title={`Iuran ${formatPeriod(period)}`}>
          {month.failed && <ErrorState onRetry={reload} />}
          {!month.data && !month.failed && <Skeleton className="h-40" />}
          {month.data?.length === 0 && (
            <EmptyState title="Belum ada tagihan" description="Tagihan terbit otomatis tiap awal bulan." />
          )}
          {month.data && month.data.length > 0 && <MonthSummary bills={month.data} />}
        </Panel>
        </div>
      </div>

      <Panel title="Denah rumah" aside={<Legend />}>
        {failed && <ErrorState onRetry={reload} />}
        {!ready && !failed && <Skeleton className="h-40" />}
        {houses.data?.length === 0 && (
          <EmptyState
            title="Belum ada rumah"
            description="Tambahkan rumah agar tagihan bisa terbit."
            action={<Button onClick={() => router.push('/admin/residents')}>Tambah rumah</Button>}
          />
        )}
        {ready && <HouseMap houses={houses.data!} overdue={overdue.data!} month={month.data!} />}
      </Panel>

      {groups.length > 0 && (
        <Panel
          title="Tunggakan terbesar"
          aside={
            <Link href="/admin/bills" className="inline-flex min-h-11 items-center font-semibold text-primary underline">
              Lihat semua ({groups.length} rumah)
            </Link>
          }
        >
          <List label="Tunggakan terbesar">
            {groups.slice(0, 5).map(({ house, bills, total }) => (
              <ListItem
                key={house.id}
                title={houseLabel(house)}
                description={`${monthCount(bills)} bulan belum dibayar`}
                trailing={<Money amount={total} className="font-bold" />}
                onClick={() => router.push(`/admin/residents/${house.id}`)}
              />
            ))}
          </List>
        </Panel>
      )}

      {cash && (
        <CashForm
          onClose={() => setCash(false)}
          onSaved={() => {
            setCash(false);
            reload();
            toast.success('Pembayaran tunai dicatat');
          }}
        />
      )}
    </div>
  );
}
