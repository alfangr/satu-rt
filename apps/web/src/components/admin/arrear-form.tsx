'use client';

import { addMonths, arrearSchema, currentPeriod, formatPeriod, type AppSettings, type House } from '@satu-rt/shared';
import { api, Button, Dialog, errorMessages, ErrorState, Input, ListSkeleton, Select, useOnline, useResource } from '@satu-rt/ui';
import { useState, type FormEvent } from 'react';
import { houseLabel } from './arrears';
import { fieldErrors, FormError } from './forms';

/** The last five years, newest first. */
export const periodOptions = () =>
  Array.from({ length: 60 }, (_, index) => addMonths(currentPeriod(), -index)).map((value) => ({
    value,
    label: formatPeriod(value),
  }));

function Fields({ houses, fee, onSaved }: { houses: House[]; fee: number | undefined; onSaved: () => void }) {
  const [houseId, setHouseId] = useState('');
  const [period, setPeriod] = useState(addMonths(currentPeriod(), -1));
  const [amount, setAmount] = useState(fee ? String(fee) : '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [loading, setLoading] = useState(false);
  const online = useOnline();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = arrearSchema.safeParse({ houseId, period, amount: Number(amount) });
    if (!input.success) return setErrors(fieldErrors(input.error.issues));
    setErrors({});
    setLoading(true);
    const result = await api('/admin/bills', input.data);
    if (!result.code) return onSaved();
    setLoading(false);
    setErrors({ form: errorMessages[result.code] });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Select
        label="Rumah"
        value={houseId}
        error={errors.houseId}
        options={[
          { value: '', label: 'Pilih rumah' },
          ...houses.map((house) => ({ value: house.id, label: houseLabel(house) })),
        ]}
        onChange={(event) => setHouseId(event.target.value)}
      />
      <Select label="Bulan tagihan" value={period} options={periodOptions()} onChange={(e) => setPeriod(e.target.value)} />
      <Input
        label="Nominal (Rp)"
        inputMode="numeric"
        value={amount}
        error={errors.amount}
        onChange={(event) => setAmount(event.target.value.replace(/\D/g, ''))}
      />
      <FormError>{errors.form}</FormError>
      <Button type="submit" size="lg" block loading={loading} disabled={!online}>
        Simpan tagihan
      </Button>
    </form>
  );
}

export function ArrearForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const houses = useResource<House[]>('/admin/houses');
  const settings = useResource<{ settings: AppSettings | null }>('/admin/settings');
  const failed = houses.failed || settings.failed;
  return (
    <Dialog open onClose={onClose} title="Input tunggakan lama">
      {failed && (
        <ErrorState
          onRetry={() => {
            void houses.reload();
            void settings.reload();
          }}
        />
      )}
      {!failed && (!houses.data || !settings.data) && <ListSkeleton />}
      {houses.data && settings.data && (
        <Fields houses={houses.data} fee={settings.data.settings?.feeAmount} onSaved={onSaved} />
      )}
    </Dialog>
  );
}
