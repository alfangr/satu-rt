import { EmptyState } from '@satu-rt/ui';

export default function Page() {
  return (
    <>
      <h1 className="text-2xl font-bold">Verifikasi</h1>
      <EmptyState title="Segera tersedia" description="Bukti bayar yang menunggu akan tampil di sini." />
    </>
  );
}
