'use client';

import { formatPeriod, rejectSchema, type AdminPayment } from '@satu-rt/shared';
import {
  api, Button, Dialog, errorMessages, ErrorState, Input, Money, Skeleton, useOnline, useResource, useToast,
} from '@satu-rt/ui';
import { useState } from 'react';
import { announcePaymentsChanged } from './events';
import { houseLabel } from './arrears';
import { FormError } from './forms';

export const methodLabel = { QRIS: 'QRIS', TRANSFER: 'Transfer', CASH: 'Tunai' };
export const monthList = (payment: { months: { period: string }[] }) =>
  payment.months.map((month) => formatPeriod(month.period)).join(', ');

/** Look at the proof, then confirm approval or give a rejection reason. */
export function PaymentDetail({ id, onProcessed, heading = false }: { id: string; onProcessed: () => void; heading?: boolean }) {
  const { data, failed, reload } = useResource<AdminPayment & { proofUrl: string | null }>(`/admin/payments/${id}`);
  const [step, setStep] = useState<'view' | 'approve' | 'reject'>('view');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const online = useOnline();
  const toast = useToast();

  async function process(action: 'approve' | 'reject') {
    const input = rejectSchema.safeParse({ reason });
    if (action === 'reject' && !input.success) return setError(input.error.issues[0]?.message);
    setError(undefined);
    setLoading(true);
    const result = await api(`/admin/payments/${id}/${action}`, action === 'reject' ? input.data : undefined, 'POST');
    setLoading(false);
    if (result.code && result.code !== 'ALREADY_PROCESSED') return setError(errorMessages[result.code]);
    if (result.code) toast.error(errorMessages[result.code]);
    else toast.success(action === 'approve' ? 'Pembayaran disetujui' : 'Pembayaran ditolak');
    announcePaymentsChanged();
    onProcessed();
  }

  return (
    <div className="flex flex-col gap-4">
      {heading && data && <h2 className="text-2xl font-bold">{houseLabel(data.house)}</h2>}
      {failed && <ErrorState onRetry={reload} />}
      {!data && !failed && <Skeleton className="h-64" />}
      {data && (
        <>
          <div>
            <p>{monthList(data)}</p>
            <Money amount={data.total} className="text-2xl font-bold" />
            <p className="text-muted">
              {methodLabel[data.method]} dari {data.payerName}
            </p>
          </div>
          {step === 'view' && (
            <>
              {data.proofUrl ? (
                <a href={data.proofUrl} target="_blank" rel="noreferrer">
                  <img src={data.proofUrl} alt="Bukti bayar" className="max-h-[55dvh] w-full rounded-control border border-line object-contain" />
                </a>
              ) : (
                <p className="text-overdue">Foto bukti tidak bisa dimuat.</p>
              )}
              <div className="flex gap-2">
                <Button variant="danger" block onClick={() => setStep('reject')}>
                  Tolak
                </Button>
                <Button block onClick={() => setStep('approve')}>
                  Setujui
                </Button>
              </div>
            </>
          )}
          {step === 'approve' && (
            <p>Setujui pembayaran ini? Tagihan menjadi lunas dan uang masuk ke kas.</p>
          )}
          {step === 'reject' && (
            <Input label="Alasan penolakan" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
          )}
          {step !== 'view' && (
            <>
              <FormError>{error}</FormError>
              <div className="flex gap-2">
                <Button variant="secondary" block disabled={loading} onClick={() => { setStep('view'); setError(undefined); }}>
                  Kembali
                </Button>
                <Button
                  block
                  variant={step === 'reject' ? 'danger' : 'primary'}
                  loading={loading}
                  disabled={!online}
                  onClick={() => process(step)}
                >
                  {step === 'reject' ? 'Tolak pembayaran' : 'Ya, setujui'}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export function PaymentReview({ id, title, onClose, onProcessed }: { id: string; title: string; onClose: () => void; onProcessed: () => void }) {
  return (
    <Dialog open onClose={onClose} title={title}>
      <PaymentDetail id={id} onProcessed={onProcessed} />
    </Dialog>
  );
}
