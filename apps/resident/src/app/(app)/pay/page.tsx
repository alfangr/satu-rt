'use client';

import { formatPeriod, type PaymentOptions } from '@satu-rt/shared';
import {
  api, Button, buttonClass, ConfirmDialog, EmptyState, ErrorState, errorMessages, ListSkeleton, Money,
  MonthPicker, newKey, PhotoField, ProgressBar, SuccessState, uploadFile, useOnline, useResource,
} from '@satu-rt/ui';
import { ArrowLeft, Copy } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

type Method = 'QRIS' | 'TRANSFER';

function PayForm({ options, reload }: { options: PaymentOptions; reload: () => void }) {
  const online = useOnline();
  const { months, bank, qrisUrl } = options;
  // Everything already billed and unpaid starts selected, oldest first.
  const [count, setCount] = useState(() => Math.max(1, months.filter((month) => month.billed).length));
  const [method, setMethod] = useState<Method>(qrisUrl ? 'QRIS' : 'TRANSFER');
  const [photo, setPhoto] = useState<Blob>();
  const [progress, setProgress] = useState<number>();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState(false);
  // Retrying the same selection reuses the key, so it cannot be recorded twice.
  const idempotencyKey = useMemo(() => (count > 0 ? newKey() : ''), [count]);
  const chosen = months.slice(0, count);
  const total = chosen.reduce((sum, month) => sum + month.amount, 0);
  const sending = progress !== undefined;

  function fail(message: string) {
    setProgress(undefined);
    setError(message);
  }

  async function send() {
    if (!photo) return;
    setConfirming(false);
    setError(undefined);
    setProgress(0);
    const upload = await api<{ url: string; path: string }>('/payments/upload-url', { contentType: photo.type });
    if (!upload.data) return fail(errorMessages[upload.code]);
    if (!(await uploadFile(upload.data.url, photo, setProgress))) return fail('Foto gagal diunggah. Coba lagi.');
    const result = await api('/payments', {
      count,
      expectedTotal: total,
      method,
      proofPath: upload.data.path,
      idempotencyKey,
    });
    if (!result.code) return setDone(true);
    fail(errorMessages[result.code]);
    if (result.code === 'AMOUNT_CHANGED') reload();
  }

  if (done) {
    return (
      <>
        <SuccessState title="Bukti terkirim">
          <p className="text-muted">Menunggu verifikasi pengurus.</p>
        </SuccessState>
        <Link href="/" className={buttonClass({ size: 'lg', block: true })}>
          Kembali ke Beranda
        </Link>
      </>
    );
  }
  if (!bank && !qrisUrl) {
    return (
      <EmptyState title="Cara bayar belum diatur" description="Hubungi pengurus untuk mengisi rekening atau QRIS RT." />
    );
  }

  return (
    <>
      <MonthPicker months={months} count={count} onChange={setCount} />
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">Total</span>
        <Money amount={total} animated className="text-3xl font-bold" />
      </div>

      {qrisUrl && bank && (
        <div className="flex gap-2">
          {(['QRIS', 'TRANSFER'] as const).map((value) => (
            <Button
              key={value}
              block
              variant={method === value ? 'primary' : 'secondary'}
              aria-pressed={method === value}
              onClick={() => setMethod(value)}
            >
              {value === 'QRIS' ? 'QRIS' : 'Transfer'}
            </Button>
          ))}
        </div>
      )}
      {method === 'QRIS' && qrisUrl && (
        <img src={qrisUrl} alt="Kode QRIS kas RT" className="max-h-[70dvh] w-full rounded-control border border-line bg-surface object-contain" />
      )}
      {method === 'TRANSFER' && bank && (
        <div className="flex items-center justify-between gap-3 border-y border-line py-3">
          <div>
            <p className="text-muted">{bank.name}</p>
            <p className="text-xl font-bold tabular-nums">{bank.account}</p>
            {bank.holder && <p>a.n. {bank.holder}</p>}
          </div>
          <Button
            variant="secondary"
            onClick={async () => {
              await navigator.clipboard?.writeText(bank.account);
              setCopied(true);
            }}
          >
            <Copy aria-hidden className="size-5" />
            {copied ? 'Tersalin' : 'Salin'}
          </Button>
        </div>
      )}

      <PhotoField label="Pilih foto bukti" onChange={setPhoto} />
      {sending && <ProgressBar fraction={progress} />}
      {error && (
        <p role="alert" className="rounded-control bg-overdue-bg px-3 py-2 text-overdue">
          {error}
        </p>
      )}
      <Button size="lg" block loading={sending} disabled={!photo || count < 1 || !online} onClick={() => setConfirming(true)}>
        Kirim bukti
      </Button>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={send}
        title="Kirim bukti bayar?"
        confirmLabel="Kirim"
      >
        <p>
          {chosen.map((month) => formatPeriod(month.period)).join(', ')}. Total <Money amount={total} className="font-bold" />.
        </p>
      </ConfirmDialog>
    </>
  );
}

export default function PayPage() {
  const { data, failed, reload } = useResource<PaymentOptions>('/payments/options');
  return (
    <div className="flex flex-col gap-4">
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 self-start font-semibold text-primary">
        <ArrowLeft aria-hidden className="size-5" />
        Beranda
      </Link>
      <h1 className="text-2xl font-bold">Bayar iuran</h1>
      {failed && <ErrorState onRetry={reload} />}
      {!data && !failed && <ListSkeleton rows={4} />}
      {data && data.months.length === 0 && (
        <EmptyState title="Tidak ada bulan yang bisa dibayar" description="Iuran sudah dibayar sampai 12 bulan ke depan." />
      )}
      {data && data.months.length > 0 && <PayForm options={data} reload={reload} />}
    </div>
  );
}
