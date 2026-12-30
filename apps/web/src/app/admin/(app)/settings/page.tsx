'use client';

import { settingsSchema, type AppSettings } from '@satu-rt/shared';
import { AmountInput, api, Button, ConfirmDialog, ErrorState, errorMessages, Input, ListSkeleton, useOnline, useResource, useToast, InstallGuide } from '@satu-rt/ui';
import { useState, type FormEvent } from 'react';
import { fieldErrors, FormError } from '@/components/admin/forms';
import { PageHeader, Panel } from '@/components/admin/layout-parts';
import { OwnHouse } from '@/components/admin/own-house';
import { QrisSettings } from '@/components/admin/qris-settings';

function SettingsForm({ settings, name }: { settings: AppSettings | null; name: string }) {
  const toast = useToast();
  const online = useOnline();
  const [form, setForm] = useState({
    rtName: name,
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <Panel title="Iuran">
      {field('rtName', 'Nama RT')}
      <AmountInput
        label="Iuran per bulan (Rp)"
        hint="Berlaku untuk semua rumah. Tagihan lama tidak berubah."
        value={form.feeAmount}
        error={errors.feeAmount}
        onChange={(feeAmount) => setForm({ ...form, feeAmount })}
      />
      {field('dueDay', 'Tanggal jatuh tempo', true, 'Tanggal 1 sampai 28.')}
      </Panel>
      <Panel title="Rekening RT">
      <p className="text-muted">Warga melihat rekening ini saat memilih bayar lewat transfer.</p>
      {field('bankName', 'Nama bank')}
      {field('bankAccount', 'Nomor rekening', true)}
      {field('bankHolder', 'Atas nama')}
      </Panel>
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
  const { data, failed, reload } = useResource<{ rtName: string; settings: AppSettings | null }>('/admin/settings');
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Pengaturan" />
      {failed && <ErrorState onRetry={reload} />}
      {!data && !failed && <ListSkeleton />}
      {data && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <SettingsForm settings={data.settings} name={data.rtName} />
          <div className="flex flex-col gap-5">
            <OwnHouse />
            {data.settings && (
              <Panel>
                <QrisSettings />
              </Panel>
            )}
          </div>
        </div>
      )}
      <div className="max-w-md">
        <InstallGuide />
      </div>
    </div>
  );
}
