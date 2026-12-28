'use client';

import type { House, PayableMonth } from '@satu-rt/shared';
import {
  api, Button, Dialog, EmptyState, errorMessages, ErrorState, ListSkeleton, Money, MonthPicker, newKey, Select,
  useOnline, useResource,
} from '@satu-rt/ui';
import { useMemo, useState } from 'react';
import { houseLabel } from './arrears';
import { FormError } from './forms';

function Months({ houseId, onSaved }: { houseId: string; onSaved: () => void }) {
  const { data, failed, reload } = useResource<PayableMonth[]>(`/admin/houses/${houseId}/payable`);
  const [count, setCount] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const online = useOnline();
  const idempotencyKey = useMemo(() => (count > 0 ? newKey() : ''), [count]);
  const total = data?.slice(0, count).reduce((sum, month) => sum + month.amount, 0) ?? 0;

  async function save() {
    setLoading(true);
    setError(undefined);
    const result = await api('/admin/payments/cash', { houseId, count, expectedTotal: total, idempotencyKey });
    if (!result.code) return onSaved();
    setLoading(false);
    setConfirming(false);
    setError(errorMessages[result.code]);
    void reload();
  }

  if (failed) return <ErrorState onRetry={reload} />;
  if (!data) return <ListSkeleton />;
  if (data.length === 0) {
    return <EmptyState title="Tidak ada bulan yang bisa dibayar" description="Rumah ini sudah lunas." />;
  }
  return (
    <>
      <MonthPicker months={data} count={count} onChange={(value) => { setCount(value); setConfirming(false); }} />
      <p className="flex items-baseline justify-between">
        <span className="font-semibold">Total</span>
        <Money amount={total} animated className="text-2xl font-bold" />
      </p>
      <FormError>{error}</FormError>
      {confirming && <p>Uang sudah diterima? Tagihan langsung lunas dan masuk ke kas.</p>}
      <Button
        size="lg"
        block
        loading={loading}
        disabled={count < 1 || !online}
        onClick={() => (confirming ? void save() : setConfirming(true))}
      >
        {confirming ? 'Ya, sudah diterima' : 'Catat tunai'}
      </Button>
    </>
  );
}

export function CashForm({
  initialHouseId = '',
  onClose,
  onSaved,
}: {
  initialHouseId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const houses = useResource<House[]>('/admin/houses');
  const [houseId, setHouseId] = useState(initialHouseId);
  return (
    <Dialog open onClose={onClose} title="Catat tunai">
      {houses.failed && <ErrorState onRetry={houses.reload} />}
      {!houses.data && !houses.failed && <ListSkeleton rows={1} />}
      {houses.data && (
        <Select
          label="Rumah"
          value={houseId}
          options={[
            { value: '', label: 'Pilih rumah' },
            ...houses.data.map((house) => ({ value: house.id, label: houseLabel(house) })),
          ]}
          onChange={(event) => setHouseId(event.target.value)}
        />
      )}
      {houseId && <Months key={houseId} houseId={houseId} onSaved={onSaved} />}
    </Dialog>
  );
}
