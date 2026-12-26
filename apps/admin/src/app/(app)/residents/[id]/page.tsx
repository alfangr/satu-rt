'use client';

import type { House, Resident } from '@satu-rt/shared';
import {
  api, Button, ConfirmDialog, Dialog, EmptyState, ErrorState, errorMessages, List, ListItem, ListSkeleton,
  useResource, useToast,
} from '@satu-rt/ui';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { HouseForm, ResidentForm } from '../../../../components/forms';

type Open =
  | { kind: 'house' }
  | { kind: 'resident'; resident?: Resident }
  | { kind: 'reset'; resident: Resident }
  | { kind: 'pin'; name: string; pin: string };

export default function HousePage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data: house, failed, reload } = useResource<House>(`/admin/houses/${id}`);
  const [open, setOpen] = useState<Open>();
  const [resetting, setResetting] = useState(false);
  const close = () => setOpen(undefined);

  async function resetPin(resident: Resident) {
    setResetting(true);
    const result = await api<{ initialPin: string }>(`/admin/residents/${resident.id}/reset-pin`, undefined, 'POST');
    setResetting(false);
    if (result.data) return setOpen({ kind: 'pin', name: resident.name, pin: result.data.initialPin });
    close();
    toast.error(errorMessages[result.code]);
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href="/residents" className="inline-flex min-h-11 items-center gap-2 self-start font-semibold text-primary">
        <ArrowLeft aria-hidden className="size-5" />
        Daftar rumah
      </Link>
      {failed && <ErrorState onRetry={reload} />}
      {!house && !failed && <ListSkeleton />}
      {house && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">{`Blok ${house.block} No. ${house.number}`}</h1>
              <p className="text-muted">{house.isActive ? 'Rumah aktif' : 'Rumah nonaktif'}</p>
            </div>
            <Button variant="secondary" onClick={() => setOpen({ kind: 'house' })}>
              Ubah rumah
            </Button>
          </div>
          <Button className="self-start" onClick={() => setOpen({ kind: 'resident' })}>
            Tambah warga
          </Button>
          {house.residents.length === 0 ? (
            <EmptyState title="Belum ada warga" description="Tambahkan warga agar bisa masuk ke aplikasi." />
          ) : (
            <List label="Warga di rumah ini">
              {house.residents.map((resident) => (
                <ListItem
                  key={resident.id}
                  title={resident.name}
                  description={[
                    `0${resident.phone.slice(2)}`,
                    resident.role === 'ADMIN' ? 'Pengurus' : 'Warga',
                    resident.isActive ? null : 'Nonaktif',
                  ].filter(Boolean).join(' · ')}
                  trailing={
                    <span className="flex flex-col gap-2 sm:flex-row">
                      <Button variant="secondary" onClick={() => setOpen({ kind: 'resident', resident })}>
                        Ubah
                      </Button>
                      <Button variant="ghost" onClick={() => setOpen({ kind: 'reset', resident })}>
                        Reset PIN
                      </Button>
                    </span>
                  }
                />
              ))}
            </List>
          )}

          {open?.kind === 'house' && (
            <HouseForm
              house={house}
              onClose={close}
              onSaved={() => {
                close();
                toast.success('Rumah disimpan');
                void reload();
              }}
            />
          )}
          {open?.kind === 'resident' && (
            <ResidentForm
              houseId={house.id}
              resident={open.resident}
              onClose={close}
              onSaved={(pin) => {
                const name = open.resident?.name;
                if (pin) setOpen({ kind: 'pin', name: name ?? 'warga baru', pin });
                else {
                  close();
                  toast.success('Data warga disimpan');
                }
                void reload();
              }}
            />
          )}
          <ConfirmDialog
            open={open?.kind === 'reset'}
            onClose={close}
            onConfirm={() => open?.kind === 'reset' && void resetPin(open.resident)}
            loading={resetting}
            title="Reset PIN?"
            confirmLabel="Reset PIN"
            danger
          >
            <p>{open?.kind === 'reset' ? `${open.resident.name} akan keluar dari semua perangkat dan mendapat PIN baru.` : ''}</p>
          </ConfirmDialog>
          <Dialog open={open?.kind === 'pin'} onClose={close} title="PIN awal">
            {open?.kind === 'pin' && (
              <>
                <p>Sampaikan PIN ini kepada {open.name}. PIN hanya ditampilkan sekali.</p>
                <p className="text-3xl font-bold tracking-[0.3em] tabular-nums">{open.pin}</p>
                <Button onClick={close}>Sudah dicatat</Button>
              </>
            )}
          </Dialog>
        </>
      )}
    </div>
  );
}
