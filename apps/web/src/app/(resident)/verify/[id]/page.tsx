import { billTitle, formatRupiah } from '@satu-rt/shared';
import { Brand } from '@satu-rt/ui';
import { CircleCheck, CircleSlash, CircleX } from 'lucide-react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { services } from '@/server/services';

export const metadata: Metadata = { title: 'Cek kuitansi - SatuRT', robots: { index: false, follow: false } };

const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' });

const results = {
  valid: { title: 'Kuitansi sah', Icon: CircleCheck, className: 'bg-paid-bg text-paid' },
  voided: { title: 'Kuitansi dibatalkan', Icon: CircleSlash, className: 'bg-pending-bg text-pending' },
  missing: { title: 'Kuitansi tidak ditemukan', Icon: CircleX, className: 'bg-overdue-bg text-overdue' },
};

/**
 * Opened by scanning the QR on a receipt. Public on purpose: whoever is shown a receipt can check it
 * against the database. The address holds a random id, and no names are shown.
 */
export default async function VerifyReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  // Always asks the database: a receipt can be cancelled at any time.
  await connection();
  const receipt = await services().receipts.verify((await params).id);
  const { title, Icon, className } = results[!receipt ? 'missing' : receipt.voided ? 'voided' : 'valid'];

  return (
    <main className="mx-auto flex max-w-[430px] flex-col gap-4 p-4">
      <Brand />
      <h1 className={`flex items-center gap-3 rounded-sheet p-4 text-xl font-bold ${className}`}>
        <Icon aria-hidden className="size-8 shrink-0" />
        {title}
      </h1>
      {!receipt && <p>Tidak ada kuitansi seperti ini di data SatuRT. Tanyakan ke pengurus RT Anda.</p>}
      {receipt && (
        <>
          <p>Cocokkan data di bawah dengan kuitansi yang Anda terima. Yang berlaku adalah data di halaman ini.</p>
          <dl className="divide-y divide-line rounded-sheet border border-line bg-surface px-4">
            {[
              ['RT', receipt.rtName],
              ['Nomor', receipt.number],
              ['Tanggal', date.format(new Date(receipt.issuedAt))],
              ['Rumah', receipt.house],
              ...receipt.months.map((month) => [billTitle(month), formatRupiah(month.amount)]),
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-3">
                <dt className="text-muted">{label}</dt>
                <dd className="text-right font-semibold break-words">{value}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 py-3 text-xl font-bold">
              <dt>Total</dt>
              <dd>{formatRupiah(receipt.total)}</dd>
            </div>
          </dl>
        </>
      )}
    </main>
  );
}
