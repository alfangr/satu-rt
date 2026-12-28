'use client';

import { currentPeriod, displayStatus, formatPeriod, type AdminBill } from '@satu-rt/shared';
import { Button, EmptyState, ErrorState, List, ListItem, ListSkeleton, Money, Select, StatusBadge, useResource, useToast } from '@satu-rt/ui';
import { useState } from 'react';
import { ArrearForm, periodOptions } from '../../../components/arrear-form';
import { groupByHouse, houseLabel } from '../../../components/arrears';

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

const tabs = [
  { id: 'overdue', label: 'Tunggakan' },
  { id: 'month', label: 'Per bulan' },
] as const;

export default function BillsPage() {
  const toast = useToast();
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('overdue');
  const [adding, setAdding] = useState(false);
  // Changing the key reloads the lists after a new bill is saved.
  const [version, setVersion] = useState(0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Tagihan</h1>
        <Button variant="secondary" onClick={() => setAdding(true)}>
          Input tunggakan lama
        </Button>
      </div>
      <div className="flex gap-2">
        {tabs.map(({ id, label }) => (
          <Button key={id} variant={tab === id ? 'primary' : 'secondary'} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </Button>
        ))}
      </div>
      {tab === 'overdue' ? <Overdue key={version} /> : <ByMonth key={version} />}
      {adding && (
        <ArrearForm
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            setVersion((value) => value + 1);
            toast.success('Tagihan disimpan');
          }}
        />
      )}
    </div>
  );
}
