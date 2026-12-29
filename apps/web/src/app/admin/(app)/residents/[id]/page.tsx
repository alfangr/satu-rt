'use client';

import { currentPeriod, positionLabels, type AdminBill, type House, type Resident, type SessionUser } from '@satu-rt/shared';
import {
  api, Button, ConfirmDialog, EmptyState, ErrorState, errorMessages, List, ListItem, ListSkeleton,
  Skeleton, useResource, useToast,
} from '@satu-rt/ui';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { CashForm } from '@/components/admin/cash-form';
import { DuesStrip } from '@/components/admin/dues-strip';
import { HouseForm, InitialPinDialog, ResidentForm } from '@/components/admin/forms';
import { HousePayments, UnpaidBills } from '@/components/admin/house-records';
import { PageHeader, Panel } from '@/components/admin/layout-parts';

type Open =
  | { kind: 'house' }
  | { kind: 'cash' }
  | { kind: 'resident'; resident?: Resident }
  | { kind: 'reset'; resident: Resident }
  | { kind: 'pin'; name: string; pin: string };

export default function HousePage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data: house, failed, reload } = useResource<House>(`/admin/houses/${id}`);
  const { data: me, reload: reloadMe } = useResource<SessionUser>('/auth/me');
  const [open, setOpen] = useState<Open>();
  const [resetting, setResetting] = useState(false);
  const close = () => setOpen(undefined);
  const year = currentPeriod().slice(0, 4);
  const bills = useResource<AdminBill[]>(`/admin/bills?year=${year}`);

  async function resetPin(resident: Resident) {
    setResetting(true);
    const result = await api<{ initialPin: string }>(`/admin/residents/${resident.id}/reset-pin`, undefined, 'POST');
    setResetting(false);
    if (result.data) return setOpen({ kind: 'pin', name: resident.name, pin: result.data.initialPin });
    close();
    toast.error(errorMessages[result.code]);
  }

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/residents" className="inline-flex min-h-11 items-center gap-2 self-start font-semibold text-primary">
        <ArrowLeft aria-hidden className="size-5" />
        Daftar rumah
      </Link>
      {failed && <ErrorState onRetry={reload} />}
      {!house && !failed && <ListSkeleton />}
      {house && me && (
        <>
          <PageHeader
            title={`Blok ${house.block} No. ${house.number}`}
            description={house.isActive ? 'Rumah aktif' : 'Rumah nonaktif'}
            actions={
              <>
                <Button variant="secondary" onClick={() => setOpen({ kind: 'house' })}>
                  Ubah rumah
                </Button>
                <Button onClick={() => setOpen({ kind: 'cash' })}>Catat tunai</Button>
              </>
            }
          />
          <Panel title={`Iuran ${year}`}>
            {bills.failed && <ErrorState onRetry={bills.reload} />}
            {!bills.data && !bills.failed && <Skeleton className="h-24" />}
            {bills.data && <DuesStrip year={year} bills={bills.data.filter((bill) => bill.house.id === house.id)} />}
          </Panel>
          <UnpaidBills key={bills.data?.length} houseId={house.id} onChanged={() => void bills.reload()} />
          <HousePayments key={`payments-${bills.data?.filter((bill) => bill.status === 'PAID').length}`} houseId={house.id} />
          <Panel
            title="Penghuni"
            aside={
              <Button variant="secondary" onClick={() => setOpen({ kind: 'resident' })}>
                Tambah warga
              </Button>
            }
          >
            {house.residents.length === 0 ? (
              <EmptyState title="Belum ada warga" description="Tambahkan warga agar bisa masuk ke aplikasi." />
            ) : (
              <List label="Warga di rumah ini">
                {house.residents.map((resident) => (
                  <ListItem
                    key={resident.id}
                    title={resident.name}
                    description={
                      <>
                        <span className="block tabular-nums">{`0${resident.phone.slice(2)}`}</span>
                        <span className="block">
                          {resident.position ? positionLabels[resident.position] : 'Warga'}
                          {resident.isActive ? '' : ', nonaktif'}
                        </span>
                      </>
                    }
                    trailing={
                      <span className="flex flex-col gap-2 sm:flex-row">
                        {(resident.role !== 'ADMIN' || me.position === 'CHAIR' || resident.id === me.id) && (
                          <Button variant="secondary" onClick={() => setOpen({ kind: 'resident', resident })}>
                            Ubah
                          </Button>
                        )}
                        {resident.id !== me.id && (resident.role !== 'ADMIN' || me.position === 'CHAIR') && (
                          <Button variant="ghost" onClick={() => setOpen({ kind: 'reset', resident })}>
                            Reset PIN
                          </Button>
                        )}
                      </span>
                    }
                  />
                ))}
              </List>
            )}
          </Panel>

          {open?.kind === 'cash' && (
            <CashForm
              initialHouseId={house.id}
              onClose={close}
              onSaved={() => {
                close();
                toast.success('Pembayaran tunai dicatat');
                void bills.reload();
              }}
            />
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
              me={me}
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
                // Naming another chair changes what this admin may do.
                void reloadMe();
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
          <InitialPinDialog value={open?.kind === 'pin' ? open : undefined} onClose={close} />
        </>
      )}
    </div>
  );
}
