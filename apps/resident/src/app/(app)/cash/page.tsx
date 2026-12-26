import { EmptyState } from '@satu-rt/ui';

export default function Page() {
  return (
    <>
      <h1 className="text-2xl font-bold">Kas</h1>
      <EmptyState title="Segera tersedia" description="Saldo dan transaksi kas RT akan tampil di sini." />
    </>
  );
}
