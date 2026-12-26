import { EmptyState } from '@satu-rt/ui';

export default function Page() {
  return (
    <>
      <h1 className="text-2xl font-bold">Tagihan</h1>
      <EmptyState title="Segera tersedia" description="Daftar tagihan dan tunggakan akan tampil di sini." />
    </>
  );
}
