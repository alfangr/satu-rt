'use client';

import { EmptyState } from '@satu-rt/ui';
import { useSessionUser } from '../../components/session';

export default function HomePage() {
  const user = useSessionUser();
  return (
    <>
      <h1 className="text-2xl font-bold">SatuRT</h1>
      <p className="text-muted">
        {user.house ? `Blok ${user.house.block} No. ${user.house.number}` : 'Belum terhubung ke rumah'}
      </p>
      <EmptyState title="Tagihan belum tersedia" description="Ringkasan tagihan dan tombol bayar akan tampil di sini." />
    </>
  );
}
