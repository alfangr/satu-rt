'use client';

import { ezvizAccountSchema, type EzvizAccount } from '@satu-rt/shared';
import { api, Button, ConfirmDialog, Dialog, errorMessages, Input, useOnline, useToast } from '@satu-rt/ui';
import { useState, type FormEvent } from 'react';
import { fieldErrors, FormError } from '@/components/admin/forms';

/** The keys of the RT's EZVIZ account. Used inside a dialog. */
export function EzvizKeysForm({ account, onSaved }: { account: EzvizAccount | null; onSaved: () => void }) {
  const online = useOnline();
  const [form, setForm] = useState({ appKey: account?.appKey ?? '', appSecret: '' });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = ezvizAccountSchema.safeParse(form);
    if (!input.success) return setErrors(fieldErrors(input.error.issues));
    setErrors({});
    setLoading(true);
    const result = await api('/admin/ezviz', form, 'PUT');
    if (!result.code) return onSaved();
    setLoading(false);
    setErrors({ form: errorMessages[result.code] });
  }

  return (
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <p className="text-muted">
          Salin dari{' '}
          <a href="https://isgpopen.ezviz.com/" target="_blank" rel="noreferrer" className="font-semibold text-primary underline">
            situs izin Ezviz
          </a>
          . Pakai akun yang hanya berisi kamera area umum.
        </p>
        <Input
          label="AppKey"
          autoComplete="off"
          value={form.appKey}
          error={errors.appKey}
          onChange={(event) => setForm({ ...form, appKey: event.target.value })}
        />
        <Input
          label="AppSecret"
          type="password"
          autoComplete="off"
          hint="Disimpan terenkripsi dan tidak ditampilkan lagi."
          value={form.appSecret}
          error={errors.appSecret}
          onChange={(event) => setForm({ ...form, appSecret: event.target.value })}
        />
        <FormError>{errors.form}</FormError>
        <Button type="submit" size="lg" block loading={loading} disabled={!online}>
          Hubungkan
        </Button>
      </form>
  );
}

/** One quiet line under the cameras: the account is set up once and seldom touched again. */
export function EzvizAccountLine({ account, onChanged }: { account: EzvizAccount; onChanged: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState<'keys' | 'disconnect'>();
  const [loading, setLoading] = useState(false);

  async function disconnect() {
    setLoading(true);
    const result = await api('/admin/ezviz', undefined, 'DELETE');
    setLoading(false);
    if (result.code) return toast.error(errorMessages[result.code]);
    setOpen(undefined);
    onChanged();
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="text-muted">Akun Ezviz terhubung (AppKey berakhiran {account.appKey.slice(-4)}).</p>
      <Button variant="secondary" onClick={() => setOpen('keys')}>
        Ganti kunci
      </Button>
      <Button variant="secondary" onClick={() => setOpen('disconnect')}>
        Putuskan
      </Button>
      {open === 'keys' && (
        <Dialog open onClose={() => setOpen(undefined)} title="Ganti kunci Ezviz">
          <EzvizKeysForm
            account={account}
            onSaved={() => {
              setOpen(undefined);
              toast.success('Akun Ezviz terhubung.');
              onChanged();
            }}
          />
        </Dialog>
      )}
      <ConfirmDialog
        open={open === 'disconnect'}
        onClose={() => setOpen(undefined)}
        onConfirm={disconnect}
        title="Putuskan akun Ezviz?"
        confirmLabel="Putuskan"
        danger
        loading={loading}
      />
    </div>
  );
}
