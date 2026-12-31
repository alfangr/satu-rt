'use client';

import { cameraSource, type AdminCamera, type EzvizAccount } from '@satu-rt/shared';
import {
  api, Button, ConfirmDialog, EmptyState, ErrorState, errorMessages, List, ListItem, ListSkeleton, useResource, useToast,
} from '@satu-rt/ui';
import { useState } from 'react';
import { AddCameraDialog } from '@/components/admin/add-camera';
import { EzvizAccountLine } from '@/components/admin/ezviz-account';
import { PageHeader, Panel } from '@/components/admin/layout-parts';
import { CameraPlayer } from '@/components/camera-player';

export default function AdminCctvPage() {
  const { data, failed, reload } = useResource<AdminCamera[]>('/admin/cameras');
  const ezviz = useResource<{ account: EzvizAccount | null }>('/admin/ezviz');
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
  const account = ezviz.data?.account;
  // An EZVIZ camera without an account cannot play, so that is said where the admin will see it.
  const orphaned = account === null && Boolean(data?.some((camera) => cameraSource(camera.serial)?.type === 'ezviz'));
  const add = <Button onClick={() => setAdding(true)}>Tambah kamera</Button>;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="CCTV"
        description="Kamera area umum yang bisa ditonton semua warga RT ini."
        actions={data && data.length > 0 ? add : undefined}
      />
      {orphaned && (
        <p role="alert" className="rounded-control bg-overdue-bg px-3 py-2 text-overdue">
          Akun Ezviz belum terhubung, jadi kameranya belum bisa diputar. Tekan Tambah kamera untuk menghubungkan.
        </p>
      )}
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
        {data?.length === 0 && <EmptyState
            title="Belum ada kamera"
            description="Tambahkan kamera area umum, misalnya pos satpam. Anda akan dituntun."
            action={add}
          />}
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
      {account && <EzvizAccountLine account={account} onChanged={() => void ezviz.reload()} />}
      {adding && (
        <AddCameraDialog
          added={data ?? []}
          onClose={() => setAdding(false)}
          onConnected={() => void ezviz.reload()}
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
