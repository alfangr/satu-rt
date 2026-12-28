'use client';

import {
  api, Button, ConfirmDialog, errorMessages, ErrorState, PhotoField, ProgressBar, Skeleton, uploadFile, useOnline,
  useResource, useToast,
} from '@satu-rt/ui';
import { useState } from 'react';
import { FormError } from './forms';

export function QrisSettings() {
  const { data, failed, reload } = useResource<{ url: string | null }>('/admin/settings/qris');
  const [photo, setPhoto] = useState<Blob>();
  const [progress, setProgress] = useState<number>();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  // Remounts the picker after saving, which clears its preview.
  const [version, setVersion] = useState(0);
  const online = useOnline();
  const toast = useToast();

  function fail(message: string) {
    setProgress(undefined);
    setError(message);
  }

  async function save() {
    if (!photo) return;
    setConfirming(false);
    setError(undefined);
    setProgress(0);
    const upload = await api<{ url: string; path: string }>('/admin/settings/qris-upload-url', { contentType: photo.type });
    if (!upload.data) return fail(errorMessages[upload.code]);
    if (!(await uploadFile(upload.data.url, photo, setProgress))) return fail('Foto gagal diunggah. Coba lagi.');
    const result = await api('/admin/settings/qris', { path: upload.data.path }, 'PUT');
    if (result.code) return fail(errorMessages[result.code]);
    setProgress(undefined);
    setPhoto(undefined);
    setVersion((value) => value + 1);
    toast.success('QRIS disimpan');
    void reload();
  }

  return (
    <section className="flex max-w-md flex-col gap-3">
      <h2 className="text-xl font-bold">Gambar QRIS</h2>
      {failed && <ErrorState onRetry={reload} />}
      {!data && !failed && <Skeleton className="h-32" />}
      {data && !data.url && <p className="text-muted">Belum ada QRIS. Pilih gambar QRIS statis milik RT.</p>}
      {data?.url && <img src={data.url} alt="QRIS saat ini" className="max-h-64 self-start rounded-control border border-line" />}
      <PhotoField key={version} label="Pilih gambar QRIS" onChange={setPhoto} />
      {progress !== undefined && <ProgressBar fraction={progress} />}
      <FormError>{error}</FormError>
      <Button disabled={!photo || !online} loading={progress !== undefined} onClick={() => setConfirming(true)}>
        Simpan QRIS
      </Button>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={save}
        title="Ganti QRIS?"
        confirmLabel="Simpan"
      >
        <p>Warga akan membayar ke QRIS ini. Pastikan gambarnya benar.</p>
      </ConfirmDialog>
    </section>
  );
}
