'use client';

import { settingsSchema, type AppSettings } from '@satu-rt/shared';
import { api, Button, ConfirmDialog, ErrorState, errorMessages, Input, ListSkeleton, useOnline, useResource, useToast } from '@satu-rt/ui';
import { useState, type FormEvent } from 'react';
import { fieldErrors, FormError } from '../../../components/forms';

function SettingsForm({ settings }: { settings: AppSettings | null }) {
  const toast = useToast();
  const online = useOnline();
  const [form, setForm] = useState({
    rtName: settings?.rtName ?? '',
    feeAmount: settings ? String(settings.feeAmount) : '',
    dueDay: String(settings?.dueDay ?? 10),
    bankName: settings?.bankName ?? '',
    bankAccount: settings?.bankAccount ?? '',
    bankHolder: settings?.bankHolder ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [pending, setPending] = useState<object>();
  const [loading, setLoading] = useState(false);

  const field = (name: keyof typeof form, label: string, numeric = false, hint?: string) => (
    <Input
      label={label}
      hint={hint}
      inputMode={numeric ? 'numeric' : undefined}
      value={form[name]}
      error={errors[name]}
      onChange={(event) =>
        setForm({ ...form, [name]: numeric ? event.target.value.replace(/\D/g, '') : event.target.value })
      }
    />
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    const values = { ...form, feeAmount: Number(form.feeAmount), dueDay: Number(form.dueDay) };
    const input = settingsSchema.safeParse(values);
    if (!input.success) return setErrors(fieldErrors(input.error.issues));
    setErrors({});
    // Send the raw values; the API validates them with the same schema.
    setPending(values);
  }

  async function save() {
    setLoading(true);
    const result = await api('/admin/settings', pending, 'PUT');
    setLoading(false);
    setPending(undefined);
    if (result.code) return setErrors({ form: errorMessages[result.code] });
    toast.success('Pengaturan disimpan');
  }

  return (
    <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4">
      {field('rtName', 'Nama RT')}
      {field('feeAmount', 'Iuran per bulan (Rp)', true, 'Berlaku untuk semua rumah. Tagihan lama tidak berubah.')}
      {field('dueDay', 'Tanggal jatuh tempo', true, 'Tanggal 1 sampai 28.')}
      <h2 className="mt-4 text-xl font-bold">Rekening RT</h2>
      {field('bankName', 'Nama bank')}
      {field('bankAccount', 'Nomor rekening', true)}
      {field('bankHolder', 'Atas nama')}
      <FormError>{errors.form}</FormError>
      <Button type="submit" size="lg" disabled={!online}>
        Simpan pengaturan
      </Button>
      <ConfirmDialog
        open={pending !== undefined}
        onClose={() => setPending(undefined)}
        onConfirm={save}
        loading={loading}
        title="Simpan pengaturan?"
        confirmLabel="Simpan"
      >
        <p>Iuran dan jatuh tempo baru dipakai untuk tagihan berikutnya.</p>
      </ConfirmDialog>
    </form>
  );
}

export default function SettingsPage() {
  const { data, failed, reload } = useResource<{ settings: AppSettings | null }>('/admin/settings');
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Pengaturan</h1>
      {failed && <ErrorState onRetry={reload} />}
      {!data && !failed && <ListSkeleton />}
      {data && <SettingsForm settings={data.settings} />}
    </div>
  );
}
