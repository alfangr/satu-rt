'use client';

import type { House } from '@satu-rt/shared';
import { Button, EmptyState, ErrorState, Input, List, ListItem, ListSkeleton, useResource, useToast } from '@satu-rt/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { HouseForm } from '../../../components/forms';

const houseName = (house: House) => `Blok ${house.block} No. ${house.number}`;
const residentNames = (house: House) =>
  house.residents.filter((resident) => resident.isActive).map((resident) => resident.name).join(', ') || 'Belum ada warga';

export default function ResidentsPage() {
  const router = useRouter();
  const toast = useToast();
  const { data: houses, failed, reload } = useResource<House[]>('/admin/houses');
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);

  const query = search.trim().toLowerCase();
  const visible = houses?.filter((house) => `${houseName(house)} ${residentNames(house)}`.toLowerCase().includes(query));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Warga</h1>
        <Button onClick={() => setAdding(true)}>Tambah rumah</Button>
      </div>

      {failed && <ErrorState onRetry={reload} />}
      {!houses && !failed && <ListSkeleton rows={4} />}
      {houses?.length === 0 && (
        <EmptyState title="Belum ada rumah" description="Tambahkan rumah dulu, lalu isi data warganya." />
      )}

      {houses && houses.length > 0 && visible && (
        <>
          <Input label="Cari blok, nomor, atau nama" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
          {visible.length === 0 && <EmptyState title="Tidak ditemukan" description="Coba kata pencarian lain." />}
          {visible.length > 0 && (
            <>
              <div className="lg:hidden">
                <List label="Daftar rumah">
                  {visible.map((house) => (
                    <ListItem
                      key={house.id}
                      title={houseName(house)}
                      description={residentNames(house)}
                      trailing={house.isActive ? undefined : <span className="text-muted">Nonaktif</span>}
                      onClick={() => router.push(`/residents/${house.id}`)}
                    />
                  ))}
                </List>
              </div>
              <table className="hidden w-full text-left lg:table">
                <thead className="text-muted">
                  <tr className="border-b border-line">
                    <th className="py-2 pr-4 font-semibold">Rumah</th>
                    <th className="py-2 pr-4 font-semibold">Warga</th>
                    <th className="py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((house) => (
                    <tr key={house.id} className="border-b border-line">
                      <td className="pr-4">
                        <Link href={`/residents/${house.id}`} className="flex min-h-12 items-center font-semibold text-primary underline">
                          {houseName(house)}
                        </Link>
                      </td>
                      <td className="pr-4">{residentNames(house)}</td>
                      <td>{house.isActive ? 'Aktif' : 'Nonaktif'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}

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
