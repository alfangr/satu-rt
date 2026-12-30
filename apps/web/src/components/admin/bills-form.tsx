'use client';

import { addMonths, billTitle, currentPeriod, formatPeriod, newBillsSchema, type AppSettings, type BillKind, type House } from '@satu-rt/shared';
import { AmountInput, api, Button, Dialog, errorMessages, ErrorState, ListSkeleton, Money, Select, useOnline, useResource } from '@satu-rt/ui';
import { useState, type FormEvent } from 'react';
import { fieldErrors, FormError } from './forms';
import { HousePicker } from './house-picker';
import { MonthsPicker } from './months-picker';

/** The last five years, newest first. */
export const periodOptions = () =>
  Array.from({ length: 60 }, (_, index) => addMonths(currentPeriod(), -index)).map((value) => ({
    value,
    label: formatPeriod(value),
  }));

const kindOptions = [
  { value: 'DUES', label: 'Tunggakan iuran' },
  { value: 'EXTRA', label: 'Tambahan iuran' },
];

function Fields({ houses, fee, onSaved }: { houses: House[]; fee: number | undefined; onSaved: (message: string) => void }) {
  const [kind, setKind] = useState<BillKind>('DUES');
  const [houseIds, setHouseIds] = useState<string[]>([]);
  const [periods, setPeriods] = useState([addMonths(currentPeriod(), -1)]);
  const [amount, setAmount] = useState(fee ? String(fee) : '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const online = useOnline();
  // An extra charge is for houses that are lived in now. Old debt can belong to any house.
  const choices = kind === 'EXTRA' ? houses.filter((house) => house.isActive) : houses;

  function changeKind(value: string) {
    const next = value as BillKind;
    setKind(next);
    setConfirming(false);
    // The usual case for an extra charge: this month, and only the difference.
    setPeriods([next === 'EXTRA' ? currentPeriod() : addMonths(currentPeriod(), -1)]);
    setAmount(next === 'EXTRA' || !fee ? '' : String(fee));
    if (next === 'EXTRA') setHouseIds((ids) => ids.filter((id) => houses.some((house) => house.id === id && house.isActive)));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = newBillsSchema.safeParse({ houseIds, kind, periods, amount: Number(amount) });
    if (!input.success) return setErrors(fieldErrors(input.error.issues));
    setErrors({});
    if (!confirming) return setConfirming(true);
    setLoading(true);
    const result = await api<{ added: number; skipped: number }>('/admin/bills', input.data);
    if (result.data) {
      const { added, skipped } = result.data;
      return onSaved(`${added} tagihan disimpan${skipped ? `, ${skipped} dilewati karena sudah ada` : ''}`);
    }
    setLoading(false);
    setConfirming(false);
    setErrors({ form: errorMessages[result.code] });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Select label="Jenis" value={kind} options={kindOptions} onChange={changeKind} />
      <MonthsPicker
        options={periodOptions().map((option) => option.value)}
        selected={periods}
        error={errors.periods}
        onChange={(value) => { setPeriods(value); setConfirming(false); }}
      />
      <AmountInput
        label="Nominal per rumah per bulan (Rp)"
        hint={kind === 'EXTRA' ? 'Isi selisihnya saja. Ubah juga iuran di Pengaturan untuk bulan berikutnya.' : undefined}
        value={amount}
        error={errors.amount}
        onChange={(value) => { setAmount(value); setConfirming(false); }}
      />
      <HousePicker
        houses={choices}
        selected={houseIds}
        error={errors.houseIds}
        onChange={(ids) => { setHouseIds(ids); setConfirming(false); }}
      />
      <FormError>{errors.form}</FormError>
      {confirming && (
        <p>
          {periods.map((period) => billTitle({ period, kind })).join(', ')}. {houseIds.length} rumah, {periods.length} bulan, total{' '}
          <Money amount={Number(amount) * houseIds.length * periods.length} className="font-bold" />. Sudah benar?
        </p>
      )}
      <Button type="submit" size="lg" block loading={loading} disabled={!online}>
        {confirming ? 'Ya, simpan' : 'Simpan tagihan'}
      </Button>
    </form>
  );
}

export function BillsForm({ onClose, onSaved }: { onClose: () => void; onSaved: (message: string) => void }) {
  const houses = useResource<House[]>('/admin/houses');
  const settings = useResource<{ settings: AppSettings | null }>('/admin/settings');
  const failed = houses.failed || settings.failed;
  return (
    <Dialog open onClose={onClose} title="Tambah tagihan">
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
