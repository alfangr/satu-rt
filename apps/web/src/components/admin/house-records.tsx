'use client';

import { currentPeriod, type AdminBill, type PaymentSummary, billTitle } from '@satu-rt/shared';
import { api, ConfirmDialog, errorMessages, List, ListItem, Money, useResource, useToast } from '@satu-rt/ui';
import { useState } from 'react';
import { Panel } from './layout-parts';
import { methodLabel, monthList } from './payment-review';

const link = 'inline-flex min-h-11 items-center font-semibold underline';

/** Unpaid bills that can be removed if they were entered by mistake: past months, and any extra charge. */
export function UnpaidBills({ houseId, onChanged }: { houseId: string; onChanged: () => void }) {
  const toast = useToast();
  const overdue = useResource<AdminBill[]>('/admin/bills/overdue');
  const month = useResource<AdminBill[]>(`/admin/bills?period=${currentPeriod()}`);
  const [target, setTarget] = useState<AdminBill>();
  const [loading, setLoading] = useState(false);
  const past = overdue.data?.filter((bill) => bill.house.id === houseId && bill.period < currentPeriod()) ?? [];
  const extra = month.data?.filter((bill) => bill.house.id === houseId && bill.kind === 'EXTRA' && bill.status === 'UNPAID') ?? [];
  const bills = [...past, ...extra];
  if (bills.length === 0) return null;

  async function remove(bill: AdminBill) {
    setLoading(true);
    const result = await api(`/admin/bills/${bill.id}`, undefined, 'DELETE');
    setLoading(false);
    setTarget(undefined);
    if (result.code) toast.error(errorMessages[result.code]);
    else toast.success('Tagihan dihapus');
    void overdue.reload();
    void month.reload();
    onChanged();
  }

  return (
    <Panel title="Belum dibayar">
      <List label="Tagihan yang bisa dihapus">
        {bills.map((bill) => (
          <ListItem
            key={bill.id}
            title={billTitle(bill)}
            description={<Money amount={bill.amount} />}
            trailing={
              <button type="button" onClick={() => setTarget(bill)} className={`${link} cursor-pointer text-overdue`}>
                Hapus
              </button>
            }
          />
        ))}
      </List>
      <ConfirmDialog
        open={target !== undefined}
        onClose={() => setTarget(undefined)}
        onConfirm={() => target && void remove(target)}
        loading={loading}
        title="Hapus tagihan?"
        confirmLabel="Hapus"
        danger
      >
        <p>
          {target && `Tagihan ${billTitle(target)} akan dihapus. Lakukan hanya jika tagihan ini salah input.`}
        </p>
      </ConfirmDialog>
    </Panel>
  );
}

export function HousePayments({ houseId }: { houseId: string }) {
  const { data } = useResource<{ payments: PaymentSummary[] }>(`/admin/houses/${houseId}/payments`);
  const issued = data?.payments.filter((payment) => payment.receipt) ?? [];
  if (issued.length === 0) return null;
  return (
    <Panel title="Kuitansi">
      <List label="Kuitansi rumah ini">
        {issued.map((payment) => (
          <ListItem
            key={payment.id}
            title={monthList(payment)}
            description={
              <>
                <Money amount={payment.total} /> {methodLabel[payment.method]}
                {payment.receipt!.voided && ', dibatalkan'}
              </>
            }
            trailing={
              <a href={`/api/receipts/${payment.id}`} target="_blank" rel="noreferrer" className={`${link} text-primary`}>
                Lihat
              </a>
            }
          />
        ))}
      </List>
    </Panel>
  );
}
