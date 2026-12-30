'use client';

import { currentPeriod, type AdminBill, type House } from '@satu-rt/shared';
import { Button, EmptyState, ErrorState, Input, List, ListItem, ListSkeleton, StatusBadge, useResource, useToast } from '@satu-rt/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { HouseForm } from '@/components/admin/forms';
import { ImportResidents } from '@/components/admin/import-residents';
import { PageHeader, Panel } from '@/components/admin/layout-parts';
import { byBlock, houseState } from '@/components/admin/status';

const houseName = (house: House) => `Blok ${house.block} No. ${house.number}`;
const residentNames = (house: House) =>
  house.residents.filter((resident) => resident.isActive).map((resident) => resident.name).join(', ') || 'Belum ada warga';

export default function ResidentsPage() {
  const router = useRouter();
  const toast = useToast();
  const { data: houses, failed, reload } = useResource<House[]>('/admin/houses');
  const overdue = useResource<AdminBill[]>('/admin/bills/overdue');
  const month = useResource<AdminBill[]>(`/admin/bills?period=${currentPeriod()}`);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);

  const query = search.trim().toLowerCase();
  const visible = houses?.filter((house) => `${houseName(house)} ${residentNames(house)}`.toLowerCase().includes(query)) ?? [];
  const people = houses?.flatMap((house) => house.residents).filter((resident) => resident.isActive).length ?? 0;

  const trailing = (house: House) => {
    if (!house.isActive) return <span className="text-muted">Nonaktif</span>;
    if (!overdue.data || !month.data) return undefined;
    const { status } = houseState(house.id, overdue.data, month.data);
    return status === 'NONE' ? undefined : <StatusBadge status={status} />;
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Warga"
        description={houses ? `${houses.length} rumah, ${people} warga aktif` : undefined}
        actions={
          <>
            <Button variant="secondary" onClick={() => setImporting(true)}>
              Impor Excel
            </Button>
            <Button onClick={() => setAdding(true)}>Tambah rumah</Button>
          </>
        }
      />

      {failed && <ErrorState onRetry={reload} />}
      {!houses && !failed && <ListSkeleton rows={4} />}
      {houses?.length === 0 && (
        <EmptyState title="Belum ada rumah" description="Tambahkan rumah dulu, lalu isi data warganya." />
      )}

      {houses && houses.length > 0 && (
        <>
          <div className="max-w-md">
            <Input label="Cari blok, nomor, atau nama" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {visible.length === 0 && <EmptyState title="Tidak ditemukan" description="Coba kata pencarian lain." />}
          <div className="grid items-start gap-5 xl:grid-cols-2">
            {byBlock(visible).map(([block, list]) => (
              <Panel key={block} title={`Blok ${block}`} aside={<span className="text-muted">{list.length} rumah</span>}>
                <List label={`Rumah di blok ${block}`}>
                  {list.map((house) => (
                    <ListItem
                      key={house.id}
                      title={`No. ${house.number}`}
                      description={residentNames(house)}
                      trailing={trailing(house)}
                      onClick={() => router.push(`/admin/residents/${house.id}`)}
                    />
                  ))}
                </List>
              </Panel>
            ))}
          </div>
        </>
      )}

      {importing && <ImportResidents onClose={() => setImporting(false)} onImported={() => void reload()} />}
      {adding && (
        <HouseForm
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            toast.success('Rumah ditambahkan');
            void reload();
          }}
        />
      )}
    </div>
  );
}
