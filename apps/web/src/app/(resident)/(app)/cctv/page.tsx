'use client';

import type { Camera } from '@satu-rt/shared';
import { Button, EmptyState, ErrorState, List, ListItem, ListSkeleton, useResource } from '@satu-rt/ui';
import { useState } from 'react';
import { CameraPlayer } from '@/components/camera-player';

export default function CctvPage() {
  const { data, failed, reload } = useResource<Camera[]>('/cameras');
  // Video only starts after a tap: browsers may hold back video nobody asked for, and it uses bandwidth.
  const [selected, setSelected] = useState<string>();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">CCTV lingkungan</h1>
      {failed && <ErrorState onRetry={reload} />}
      {!data && !failed && <ListSkeleton rows={3} />}
      {data?.length === 0 && <EmptyState title="Belum ada kamera" description="Pengurus belum menambahkan kamera." />}
      {selected && (
        <>
          <CameraPlayer key={selected} cameraId={selected} />
          <Button variant="secondary" block onClick={() => setSelected(undefined)}>
            Tutup video
          </Button>
        </>
      )}
      {data && data.length > 0 && (
        <>
          {!selected && <p className="text-muted">Pilih lokasi untuk menonton.</p>}
          <List label="Lokasi kamera">
            {data.map((camera) => (
              <ListItem
                key={camera.id}
                title={camera.name}
                trailing={camera.id === selected ? <span className="font-bold text-primary">Ditonton</span> : 'Lihat'}
                onClick={() => setSelected(camera.id)}
              />
            ))}
          </List>
        </>
      )}
    </div>
  );
}
