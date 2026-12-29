'use client';

import { houseSchema, positionLabels, positions, residentSchema, type House, type Position, type Resident, type SessionUser } from '@satu-rt/shared';
import { api, Button, Dialog, errorMessages, Input, Select, useOnline } from '@satu-rt/ui';
import { useState, type FormEvent, type ReactNode } from 'react';

type Errors = Record<string, string | undefined>;

/** Field errors from a Zod result, keyed by field name. */
export function fieldErrors(issues: { path: PropertyKey[]; message: string }[]): Errors {
  return Object.fromEntries(issues.map((issue) => [String(issue.path[0]), issue.message]));
}

export function FormError({ children }: { children?: string }) {
  return children ? (
    <p role="alert" className="rounded-control bg-overdue-bg px-3 py-2 text-overdue">
      {children}
    </p>
  ) : null;
}

function FormDialog({
  title,
  onClose,
  onSubmit,
  loading,
  children,
}: {
  title: string;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
  loading: boolean;
  children: ReactNode;
}) {
  const online = useOnline();
  return (
    <Dialog open onClose={onClose} title={title}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {children}
        <Button type="submit" size="lg" block loading={loading} disabled={!online}>
          Simpan
        </Button>
      </form>
    </Dialog>
  );
}

const activeOptions = [
  { value: 'true', label: 'Aktif' },
  { value: 'false', label: 'Nonaktif' },
];

export function HouseForm({ house, onClose, onSaved }: { house?: House; onClose: () => void; onSaved: () => void }) {
  const [block, setBlock] = useState(house?.block ?? '');
  const [number, setNumber] = useState(house?.number ?? '');
  const [active, setActive] = useState(String(house?.isActive ?? true));
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = houseSchema.safeParse({ block, number, isActive: active === 'true' });
    if (!input.success) return setErrors(fieldErrors(input.error.issues));
    setErrors({});
    setLoading(true);
    const result = house
      ? await api(`/admin/houses/${house.id}`, input.data, 'PATCH')
      : await api('/admin/houses', input.data);
    if (!result.code) return onSaved();
    setLoading(false);
    setErrors({ form: errorMessages[result.code] });
  }

  return (
    <FormDialog title={house ? 'Ubah rumah' : 'Tambah rumah'} onClose={onClose} onSubmit={submit} loading={loading}>
      <Input label="Blok" value={block} error={errors.block} onChange={(e) => setBlock(e.target.value)} />
      <Input label="Nomor rumah" value={number} error={errors.number} onChange={(e) => setNumber(e.target.value)} />
      {house && (
        <Select
          label="Status rumah"
          value={active}
          options={activeOptions}
          hint="Rumah nonaktif tidak mendapat tagihan baru."
          onChange={setActive}
        />
      )}
      <FormError>{errors.form}</FormError>
    </FormDialog>
  );
}

export function ResidentForm({
  me,
  houseId,
  resident,
  onClose,
  onSaved,
}: {
  me: SessionUser;
  houseId: string;
  resident?: Resident;
  onClose: () => void;
  onSaved: (initialPin?: string) => void;
}) {
  const [name, setName] = useState(resident?.name ?? '');
  const [phone, setPhone] = useState(resident ? `0${resident.phone.slice(2)}` : '');
  const [role, setRole] = useState<string>(resident?.role ?? 'RESIDENT');
  const [position, setPosition] = useState<string>(resident?.position ?? 'OFFICER');
  const [active, setActive] = useState(String(resident?.isActive ?? true));
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  // Only the chair manages admins, and nobody changes their own role or status.
  const self = resident?.id === me.id;
  const chair = me.position === 'CHAIR';

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = residentSchema.safeParse({
      name, phone, role, isActive: active === 'true', position: role === 'ADMIN' ? position : undefined,
    });
    if (!input.success) return setErrors(fieldErrors(input.error.issues));
    setErrors({});
    setLoading(true);
    const result = resident
      ? await api(`/admin/residents/${resident.id}`, input.data, 'PATCH')
      : await api<{ initialPin: string }>(`/admin/houses/${houseId}/residents`, input.data);
    if (!result.code) return onSaved((result.data as { initialPin?: string } | undefined)?.initialPin);
    setLoading(false);
    setErrors({ form: errorMessages[result.code] });
  }

  return (
    <FormDialog title={resident ? 'Ubah warga' : 'Tambah warga'} onClose={onClose} onSubmit={submit} loading={loading}>
      <Input label="Nama" value={name} error={errors.name} onChange={(e) => setName(e.target.value)} />
      <Input label="Nomor HP" type="tel" inputMode="tel" value={phone} error={errors.phone} onChange={(e) => setPhone(e.target.value)} />
      {chair && !self && (
        <Select
          label="Peran"
          value={role}
          options={[
            { value: 'RESIDENT', label: 'Warga' },
            { value: 'ADMIN', label: 'Pengurus' },
          ]}
          hint="Pengurus bisa mengelola data dan memverifikasi pembayaran."
          onChange={setRole}
        />
      )}
      {chair && !self && role === 'ADMIN' && (
        <Select
          label="Jabatan"
          value={position}
          options={positions.map((value) => ({ value, label: positionLabels[value as Position] }))}
          hint={position === 'CHAIR' ? 'Setelah disimpan, Anda tidak lagi menjadi Ketua RT.' : undefined}
          onChange={setPosition}
        />
      )}
      {!chair && !self && <p className="text-muted">Hanya Ketua RT yang bisa mengatur pengurus.</p>}
      {resident && !self && (
        <Select
          label="Status warga"
          value={active}
          options={activeOptions}
          hint="Warga nonaktif tidak bisa masuk."
          onChange={setActive}
        />
      )}
      <FormError>{errors.form}</FormError>
    </FormDialog>
  );
}

export function InitialPinDialog({ value, onClose }: { value?: { name: string; pin: string }; onClose: () => void }) {
  return (
    <Dialog open={value !== undefined} onClose={onClose} title="PIN awal">
      {value && (
        <>
          <p>Sampaikan PIN ini kepada {value.name}. PIN hanya ditampilkan sekali.</p>
          <p data-testid="initial-pin" className="text-3xl font-bold tracking-[0.3em] tabular-nums">{value.pin}</p>
          <Button onClick={onClose}>Sudah dicatat</Button>
        </>
      )}
    </Dialog>
  );
}
