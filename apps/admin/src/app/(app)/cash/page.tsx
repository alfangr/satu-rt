import { EmptyState } from '@satu-rt/ui';
import { PageHeader, Panel } from '../../../components/layout-parts';

export default function CashPage() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Kas" />
      <Panel>
        <EmptyState
          title="Buku kas segera tersedia"
          description="Iuran yang disetujui sudah tercatat. Saldo dan daftar transaksinya akan tampil di sini."
        />
      </Panel>
    </div>
  );
}
