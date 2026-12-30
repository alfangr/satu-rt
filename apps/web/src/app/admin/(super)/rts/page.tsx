'use client';

import { newRtSchema, positionLabels, positions, type Position, type Rt, type RtAdmin } from '@satu-rt/shared';
import {
  api, Button, ConfirmDialog, Dialog, EmptyState, ErrorState, errorMessages, Input, List, ListItem, ListSkeleton,
  Select, useOnline, useResource, useToast,
} from '@satu-rt/ui';
import { useState, type FormEvent } from 'react';
import { fieldErrors, FormError, InitialPinDialog } from '@/components/admin/forms';
import { PageHeader, Panel } from '@/components/admin/layout-parts';

const positionOptions = positions.map((value) => ({ value, label: positionLabels[value] }));

type Open =
  | { kind: 'new' }
  | { kind: 'status'; rt: Rt }
  | { kind: 'delete'; rt: Rt }
  | { kind: 'position'; admin: RtAdmin }
  | { kind: 'reset'; admin: RtAdmin }
  | { kind: 'pin'; name: string; pin: string };

function NewRtForm({ onClose, onSaved }: { onClose: () => void; onSaved: (name: string, pin: string) => void }) {
  const online = useOnline();
  const [form, setForm] = useState({ rtName: '', name: '', phone: '', position: 'CHAIR', block: '', number: '' });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [loading, setLoading] = useState(false);
  const field = (name: keyof typeof form, label: string, hint?: string) => (
    <Input
      label={label}
      hint={hint}
      type={name === 'phone' ? 'tel' : undefined}
      value={form[name]}
      error={errors[name]}
      onChange={(event) => setForm({ ...form, [name]: event.target.value })}
    />
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = newRtSchema.safeParse(form);
    if (!input.success) return setErrors(fieldErrors(input.error.issues));
    setErrors({});
    setLoading(true);
    // Send the raw values; the API validates them with the same schema.
    const result = await api<{ initialPin: string }>('/superadmin/rts', form);
    if (result.data) return onSaved(form.name.trim(), result.data.initialPin);
    setLoading(false);
    setErrors({ form: errorMessages[result.code] });
  }

  return (
    <Dialog open onClose={onClose} title="Tambah RT">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {field('rtName', 'Nama RT', 'Contoh: RT 05 RW 02 Melati')}
        {field('name', 'Nama pengurus pertama')}
        {field('phone', 'Nomor HP pengurus')}
        <Select label="Jabatan" value={form.position} options={positionOptions} onChange={(position) => setForm({ ...form, position })} />
        {field('block', 'Blok rumah pengurus', 'Boleh dikosongkan.')}
        {field('number', 'Nomor rumah pengurus')}
        <FormError>{errors.form}</FormError>
        <Button type="submit" size="lg" block loading={loading} disabled={!online}>
          Simpan
        </Button>
      </form>
    </Dialog>
  );
}

function DeleteForm({ rt, onClose, onDeleted }: { rt: Rt; onClose: () => void; onDeleted: () => void }) {
  const online = useOnline();
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    const result = await api(`/superadmin/rts/${rt.id}`, { name }, 'DELETE');
    if (!result.code) return onDeleted();
    setLoading(false);
    setError(errorMessages[result.code]);
  }

  return (
    <Dialog open onClose={onClose} title={`Hapus ${rt.name}?`}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <p className="rounded-control bg-overdue-bg px-3 py-2 text-overdue">
          Semua rumah, warga, tagihan, pembayaran, kas, dan kuitansi RT ini hilang dan tidak bisa dikembalikan.
        </p>
        <Input
          label="Ketik nama RT untuk konfirmasi"
          hint={rt.name}
          autoComplete="off"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <FormError>{error}</FormError>
        <Button type="submit" variant="danger" size="lg" block loading={loading} disabled={name !== rt.name || !online}>
          Hapus permanen
        </Button>
      </form>
    </Dialog>
  );
}

function PositionForm({ admin, onClose, onSaved }: { admin: RtAdmin; onClose: () => void; onSaved: () => void }) {
  const online = useOnline();
  const [position, setPosition] = useState<string>(admin.position);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    const result = await api(`/superadmin/admins/${admin.id}`, { position: position as Position }, 'PATCH');
    if (!result.code) return onSaved();
    setLoading(false);
    setError(errorMessages[result.code]);
  }

  return (
    <Dialog open onClose={onClose} title={`Jabatan ${admin.name}`}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Select
          label="Jabatan"
          value={position}
          options={positionOptions}
          hint={position === 'CHAIR' ? 'Ketua RT yang lama menjadi Pengurus.' : undefined}
          onChange={setPosition}
        />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" block loading={loading} disabled={!online}>
          Simpan
        </Button>
      </form>
    </Dialog>
  );
}

export default function RtsPage() {
  const toast = useToast();
  const { data: rts, failed, reload } = useResource<Rt[]>('/superadmin/rts');
  const [open, setOpen] = useState<Open>();
  const [busy, setBusy] = useState(false);
  const close = () => setOpen(undefined);

  async function setActive(rt: Rt) {
    setBusy(true);
    const result = await api(`/superadmin/rts/${rt.id}`, { isActive: !rt.isActive }, 'PATCH');
    setBusy(false);
    close();
    if (result.code) return toast.error(errorMessages[result.code]);
    toast.success(rt.isActive ? 'RT dinonaktifkan' : 'RT diaktifkan');
    void reload();
  }

  async function resetPin(admin: RtAdmin) {
    setBusy(true);
    const result = await api<{ initialPin: string }>(`/superadmin/admins/${admin.id}/reset-pin`, undefined, 'POST');
    setBusy(false);
    if (result.data) return setOpen({ kind: 'pin', name: admin.name, pin: result.data.initialPin });
    close();
    toast.error(errorMessages[result.code]);
  }

  return (
    <>
      <PageHeader
        title="Daftar RT"
        description="Daftarkan RT beserta pengurus pertamanya. Data warga dan kas tidak terlihat di sini."
        actions={<Button onClick={() => setOpen({ kind: 'new' })}>Tambah RT</Button>}
      />
      {failed && <ErrorState onRetry={reload} />}
      {!rts && !failed && <ListSkeleton />}
      {rts?.length === 0 && <EmptyState title="Belum ada RT" description="Tambahkan RT pertama untuk mulai." />}
      {rts?.map((rt) => (
        <Panel
          key={rt.id}
          title={rt.isActive ? rt.name : `${rt.name} (nonaktif)`}
          aside={
            <span className="flex gap-2">
              {!rt.isActive && (
                <Button variant="danger" onClick={() => setOpen({ kind: 'delete', rt })}>
                  Hapus
                </Button>
              )}
              <Button variant="secondary" onClick={() => setOpen({ kind: 'status', rt })}>
                {rt.isActive ? 'Nonaktifkan' : 'Aktifkan'}
              </Button>
            </span>
          }
        >
          {!rt.admins.some((admin) => admin.position === 'CHAIR') && (
            <p className="rounded-control bg-pending-bg px-3 py-2 text-pending">Belum ada Ketua RT.</p>
          )}
          <List label={`Pengurus ${rt.name}`}>
            {rt.admins.map((admin) => (
              <ListItem
                key={admin.id}
                title={admin.name}
                description={
                  <>
                    <span className="block tabular-nums">{`0${admin.phone.slice(2)}`}</span>
                    <span className="block">
                      {positionLabels[admin.position]}
                      {admin.isActive ? '' : ', nonaktif'}
                    </span>
                  </>
                }
                trailing={
                  admin.isActive && (
                    <span className="flex flex-col gap-2 sm:flex-row">
                      <Button variant="secondary" onClick={() => setOpen({ kind: 'position', admin })}>
                        Jabatan
                      </Button>
                      <Button variant="ghost" onClick={() => setOpen({ kind: 'reset', admin })}>
                        Reset PIN
                      </Button>
                    </span>
                  )
                }
              />
            ))}
          </List>
        </Panel>
      ))}

      {open?.kind === 'new' && (
        <NewRtForm
          onClose={close}
          onSaved={(name, pin) => {
            setOpen({ kind: 'pin', name, pin });
            void reload();
          }}
        />
      )}
      {open?.kind === 'position' && (
        <PositionForm
          admin={open.admin}
          onClose={close}
          onSaved={() => {
            close();
            toast.success('Jabatan disimpan');
            void reload();
          }}
        />
      )}
      {open?.kind === 'delete' && (
        <DeleteForm
          rt={open.rt}
          onClose={close}
          onDeleted={() => {
            close();
            toast.success('RT dihapus');
            void reload();
          }}
        />
      )}
      <ConfirmDialog
        open={open?.kind === 'status'}
        onClose={close}
        onConfirm={() => open?.kind === 'status' && void setActive(open.rt)}
        loading={busy}
        title={open?.kind === 'status' && !open.rt.isActive ? 'Aktifkan RT?' : 'Nonaktifkan RT?'}
        confirmLabel={open?.kind === 'status' && !open.rt.isActive ? 'Aktifkan' : 'Nonaktifkan'}
        danger={open?.kind === 'status' && open.rt.isActive}
      >
        <p>
          {open?.kind === 'status' &&
            (open.rt.isActive
              ? `Semua pengurus dan warga ${open.rt.name} tidak bisa masuk. Datanya tetap tersimpan.`
              : `Pengurus dan warga ${open.rt.name} bisa masuk lagi.`)}
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={open?.kind === 'reset'}
        onClose={close}
        onConfirm={() => open?.kind === 'reset' && void resetPin(open.admin)}
        loading={busy}
        title="Reset PIN?"
        confirmLabel="Reset PIN"
        danger
      >
        <p>{open?.kind === 'reset' ? `${open.admin.name} akan keluar dari semua perangkat dan mendapat PIN baru.` : ''}</p>
      </ConfirmDialog>
      <InitialPinDialog value={open?.kind === 'pin' ? open : undefined} onClose={close} />
    </>
  );
}
