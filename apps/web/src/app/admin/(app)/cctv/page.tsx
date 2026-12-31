'use client';

import { cameraSource, newCameraSchema, type AdminCamera } from '@satu-rt/shared';
import {
  api, Button, ConfirmDialog, Dialog, EmptyState, ErrorState, errorMessages, Input, List, ListItem, ListSkeleton, useOnline,
  useResource, useToast,
} from '@satu-rt/ui';
import { useState, type FormEvent } from 'react';
import { fieldErrors, FormError } from '@/components/admin/forms';
import { PageHeader, Panel } from '@/components/admin/layout-parts';
import { CameraPlayer } from '@/components/camera-player';

const empty = { name: '', serial: '', verifyCode: '' };

function CameraForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const online = useOnline();
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [loading, setLoading] = useState(false);
  const field = (name: keyof typeof empty, label: string, hint: string) => (
    <Input
      label={label}
      hint={hint}
      autoComplete="off"
      value={form[name]}
      error={errors[name]}
      onChange={(event) => setForm({ ...form, [name]: event.target.value })}
    />
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = newCameraSchema.safeParse(form);
    if (!input.success) return setErrors(fieldErrors(input.error.issues));
    setErrors({});
    setLoading(true);
    const result = await api('/admin/cameras', form);
    if (!result.code) return onSaved();
    setLoading(false);
    setErrors({ form: errorMessages[result.code] });
  }

  return (
    <Dialog open onClose={onClose} title="Tambah kamera">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {field('name', 'Nama lokasi', 'Contoh: Pos satpam')}
        {field('serial', 'Nomor seri Ezviz atau link video', 'Link .m3u8 atau YouTube, diawali https://')}
        {field('verifyCode', 'Kode verifikasi', 'Hanya untuk Ezviz dengan enkripsi video aktif.')}
        <FormError>{errors.form}</FormError>
        <Button type="submit" size="lg" block loading={loading} disabled={!online}>
          Simpan
        </Button>
      </form>
    </Dialog>
  );
}

export default function AdminCctvPage() {
  const { data, failed, reload } = useResource<AdminCamera[]>('/admin/cameras');
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [watching, setWatching] = useState<string>();
  const [removing, setRemoving] = useState<AdminCamera>();
  const [loading, setLoading] = useState(false);

  async function remove() {
    if (!removing) return;
    setLoading(true);
    const result = await api(`/admin/cameras/${removing.id}`, undefined, 'DELETE');
    setLoading(false);
    if (result.code) return toast.error(errorMessages[result.code]);
    if (watching === removing.id) setWatching(undefined);
    setRemoving(undefined);
    void reload();
  }

  const watched = data?.find((camera) => camera.id === watching);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="CCTV"
        description="Kamera area umum yang bisa ditonton semua warga RT ini."
        actions={<Button onClick={() => setAdding(true)}>Tambah kamera</Button>}
      />
      {watched && (
        <Panel
          title={watched.name}
          aside={
            <Button variant="secondary" onClick={() => setWatching(undefined)}>
              Tutup video
            </Button>
          }
        >
          <div className="max-w-2xl">
            <CameraPlayer key={watched.id} cameraId={watched.id} />
          </div>
        </Panel>
      )}
      <Panel>
        {failed && <ErrorState onRetry={reload} />}
        {!data && !failed && <ListSkeleton />}
        {data?.length === 0 && <EmptyState title="Belum ada kamera" description="Tambahkan kamera area umum, misalnya pos satpam." />}
        {data && data.length > 0 && (
          <List label="Daftar kamera">
            {data.map((camera) => (
              <ListItem
                key={camera.id}
                title={camera.name}
                description={
                  cameraSource(camera.serial)?.type === 'ezviz'
                    ? `Nomor seri ${camera.serial}${camera.hasCode ? ', terenkripsi' : ''}`
                    : <span className="break-all">{camera.serial}</span>
                }
                trailing={
                  <span className="flex gap-2">
                    <Button variant="secondary" onClick={() => setWatching(camera.id)}>
                      Lihat
                    </Button>
                    <Button variant="secondary" onClick={() => setRemoving(camera)}>
                      Hapus
                    </Button>
                  </span>
                }
              />
            ))}
          </List>
        )}
      </Panel>
      {adding && (
        <CameraForm
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            void reload();
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(undefined)}
        onConfirm={remove}
        title={`Hapus kamera ${removing?.name ?? ''}?`}
        confirmLabel="Hapus"
        danger
        loading={loading}
      />
    </div>
  );
}
