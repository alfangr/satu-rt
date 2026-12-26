import { EmptyState } from '@satu-rt/ui';

export default function Page() {
  return (
    <>
      <h1 className="text-2xl font-bold">Ringkasan</h1>
      <EmptyState title="Belum ada ringkasan" description="Antrean verifikasi dan saldo kas akan tampil di sini." />
    </>
  );
}
