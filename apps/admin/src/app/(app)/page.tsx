'use client';

import type { AdminBill } from '@satu-rt/shared';
import { ErrorState, ListSkeleton, Money, useResource } from '@satu-rt/ui';
import Link from 'next/link';
import { groupByHouse } from '../../components/arrears';

export default function OverviewPage() {
  const { data, failed, reload } = useResource<AdminBill[]>('/admin/bills/overdue');
  const groups = data ? groupByHouse(data) : [];
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Ringkasan</h1>
      {failed && <ErrorState onRetry={reload} />}
      {!data && !failed && <ListSkeleton rows={1} />}
      {data && (
        <section className="flex flex-wrap items-center justify-between gap-3 border-y border-line py-4">
          <div>
            <h2 className="font-semibold">Menunggak</h2>
            {groups.length === 0 ? (
              <p className="text-muted">Tidak ada tunggakan.</p>
            ) : (
              <p>
                {groups.length} rumah, <Money amount={groups.reduce((sum, group) => sum + group.total, 0)} className="text-2xl font-bold" />
              </p>
            )}
          </div>
          <Link href="/bills" className="inline-flex min-h-11 items-center font-semibold text-primary underline">
            Lihat tagihan
          </Link>
        </section>
      )}
    </div>
  );
}
