'use client';

import type { House, SessionUser } from '@satu-rt/shared';
import { api, Button, ErrorState, errorMessages, Select, Skeleton, useOnline, useResource, useToast } from '@satu-rt/ui';
import { useState } from 'react';
import { houseLabel } from './arrears';
import { FormError } from './forms';
import { Panel } from './layout-parts';

/** Links the signed-in admin to the house they live in, so they can see and pay its dues as a resident. */
export function OwnHouse() {
  const me = useResource<SessionUser>('/auth/me');
  const houses = useResource<House[]>('/admin/houses');
  const [choice, setChoice] = useState<string>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const online = useOnline();
  const toast = useToast();

  const current = me.data?.houseId ?? '';
  const value = choice ?? current;

  async function save() {
    setError(undefined);
    setLoading(true);
    const result = await api('/admin/me/house', { houseId: value || null }, 'PUT');
    if (result.code) setError(errorMessages[result.code]);
    else {
      await me.reload();
      setChoice(undefined);
      toast.success('Rumah disimpan');
    }
    setLoading(false);
  }

  return (
    <Panel title="Rumah saya">
      <p className="text-muted">Pilih rumah Anda agar bisa melihat dan membayar iurannya sebagai warga.</p>
      {(me.failed || houses.failed) && <ErrorState onRetry={() => void Promise.all([me.reload(), houses.reload()])} />}
      {(!me.data || !houses.data) && !me.failed && !houses.failed && <Skeleton className="h-24" />}
      {me.data && houses.data && (
        <>
          <Select
            label="Rumah"
            value={value}
            onChange={setChoice}
            hint={houses.data.length ? undefined : 'Belum ada rumah. Tambahkan dulu di menu Warga.'}
            options={[
              { value: '', label: 'Belum terhubung' },
              ...houses.data
                .filter((house) => house.isActive || house.id === current)
                .map((house) => ({ value: house.id, label: houseLabel(house) })),
            ]}
          />
          <FormError>{error}</FormError>
          <Button disabled={value === current || !online} loading={loading} onClick={save}>
            Simpan rumah
          </Button>
        </>
      )}
    </Panel>
  );
}
