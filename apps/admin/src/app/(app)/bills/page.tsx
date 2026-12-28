'use client';

import { currentPeriod, displayStatus, formatPeriod, type AdminBill, type House } from '@satu-rt/shared';
import { Button, EmptyState, ErrorState, List, ListItem, ListSkeleton, Money, Select, StatusBadge, useResource, useToast } from '@satu-rt/ui';
import { useState } from 'react';
import { ArrearForm, periodOptions } from '../../../components/arrear-form';
import { groupByHouse, houseLabel } from '../../../components/arrears';
import { CashForm } from '../../../components/cash-form';
import { DuesBook } from '../../../components/dues-book';
import { Legend, PageHeader, Panel } from '../../../components/layout-parts';
import { useIsWide } from '../../../components/use-is-wide';

function Overdue() {
  const { data, failed, reload } = useResource<AdminBill[]>('/admin/bills/overdue');
  if (failed) return <ErrorState onRetry={reload} />;
  if (!data) return <ListSkeleton rows={4} />;
  const groups = groupByHouse(data);
  if (groups.length === 0) {
    return <EmptyState title="Tidak ada tunggakan" description="Semua tagihan yang sudah jatuh tempo telah dibayar." />;
  }
  return (
    <>
      <p>
        {groups.length} rumah, total <Money amount={groups.reduce((sum, group) => sum + group.total, 0)} className="font-bold" />
      </p>
      <List label="Rumah yang menunggak">
        {groups.map(({ house, bills, total }) => (
          <ListItem
            key={house.id}
            title={houseLabel(house)}
            description={bills.map((bill) => formatPeriod(bill.period)).join(', ')}
            trailing={<Money amount={total} className="font-bold" />}
          />
        ))}
      </List>
    </>
  );
}

function ByMonth() {
  const [period, setPeriod] = useState(currentPeriod());
  const [status, setStatus] = useState('');
  const { data, failed, reload } = useResource<AdminBill[]>(`/admin/bills?period=${period}`);
  const collator = new Intl.Collator('id', { numeric: true });
  const bills = data
    ?.filter((bill) => !status || displayStatus(bill) === status)
    .sort((a, b) => collator.compare(houseLabel(a.house), houseLabel(b.house)));

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Bulan" value={period} options={periodOptions()} onChange={(e) => setPeriod(e.target.value)} />
        <Select
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            { value: '', label: 'Semua' },
            { value: 'UNPAID', label: 'Belum dibayar' },
            { value: 'OVERDUE', label: 'Menunggak' },
            { value: 'PENDING', label: 'Menunggu' },
            { value: 'PAID', label: 'Lunas' },
          ]}
        />
      </div>
      {failed && <ErrorState onRetry={reload} />}
      {!data && !failed && <ListSkeleton rows={4} />}
      {data?.length === 0 && (
        <EmptyState title="Belum ada tagihan" description="Tagihan bulan ini terbit otomatis untuk setiap rumah aktif." />
      )}
      {data && data.length > 0 && bills?.length === 0 && (
        <EmptyState title="Tidak ada tagihan" description="Pilih status lain." />
      )}
      {bills && bills.length > 0 && (
        <List label={`Tagihan ${formatPeriod(period)}`}>
          {bills.map((bill) => (
            <ListItem
              key={bill.id}
              title={houseLabel(bill.house)}
              description={<Money amount={bill.amount} />}
              trailing={<StatusBadge status={displayStatus(bill)} />}
            />
          ))}
        </List>
      )}
    </>
  );
}

function Book() {
  const thisYear = Number(currentPeriod().slice(0, 4));
  const [year, setYear] = useState(String(thisYear));
  const houses = useResource<House[]>('/admin/houses');
  const bills = useResource<AdminBill[]>(`/admin/bills?year=${year}`);
  const failed = houses.failed || bills.failed;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-40">
          <Select
            label="Tahun"
            value={year}
            options={Array.from({ length: 6 }, (_, index) => String(thisYear + 1 - index)).map((value) => ({ value, label: value }))}
            onChange={(event) => setYear(event.target.value)}
          />
        </div>
        <Legend />
      </div>
      {failed && (
        <ErrorState
          onRetry={() => {
            void houses.reload();
            void bills.reload();
          }}
        />
      )}
      {(!houses.data || !bills.data) && !failed && <ListSkeleton rows={4} />}
      {houses.data?.length === 0 && <EmptyState title="Belum ada rumah" description="Tambahkan rumah di menu Warga." />}
      {houses.data && houses.data.length > 0 && bills.data && (
        <DuesBook year={year} houses={houses.data} bills={bills.data} />
      )}
    </>
  );
}

const tabs = [
  { id: 'book', label: 'Buku iuran' },
  { id: 'overdue', label: 'Tunggakan' },
] as const;

export default function BillsPage() {
  const toast = useToast();
  const wide = useIsWide();
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('book');
  const [adding, setAdding] = useState(false);
  const [cash, setCash] = useState(false);
  // Changing the key reloads the lists after a new bill is saved.
  const [version, setVersion] = useState(0);
  const saved = (message: string) => {
    setAdding(false);
    setCash(false);
    setVersion((value) => value + 1);
    toast.success(message);
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Tagihan"
        actions={
          <>
            <Button variant="secondary" onClick={() => setAdding(true)}>
              Input tunggakan lama
            </Button>
            <Button onClick={() => setCash(true)}>Catat tunai</Button>
          </>
        }
      />
      <div className="flex gap-6 border-b border-line">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={`-mb-px min-h-12 cursor-pointer border-b-2 text-lg focus-visible:outline-2 focus-visible:outline-primary ${
              tab === id ? 'border-primary font-bold text-primary' : 'border-transparent text-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <Panel>
        {tab === 'overdue' && <Overdue key={version} />}
        {/* A twelve column book does not fit a phone, so it lists one month instead. */}
        {tab === 'book' && (wide ? <Book key={version} /> : <ByMonth key={version} />)}
      </Panel>
      {cash && <CashForm onClose={() => setCash(false)} onSaved={() => saved('Pembayaran tunai dicatat')} />}
      {adding && <ArrearForm onClose={() => setAdding(false)} onSaved={() => saved('Tagihan disimpan')} />}
    </div>
  );
}
