'use client';

import { rejectSchema, type CashEntry } from '@satu-rt/shared';
import { api, Button, Dialog, entryNote, entryTitle, errorMessages, Input, useOnline } from '@satu-rt/ui';
import { useState, type FormEvent } from 'react';
import { FormError } from './forms';

export function ReverseForm({ entry, onClose, onSaved }: { entry: CashEntry; onClose: () => void; onSaved: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const online = useOnline();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = rejectSchema.safeParse({ reason });
    if (!input.success) return setError('Tulis alasan, minimal 3 huruf');
    setError(undefined);
    setLoading(true);
    const result = await api(`/admin/cash/${entry.id}/reverse`, input.data, 'POST');
    if (!result.code) return onSaved();
    setLoading(false);
    setError(errorMessages[result.code]);
  }

  return (
    <Dialog open onClose={onClose} title="Batalkan transaksi">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div>
          <p className="font-semibold">{entryTitle(entry)}</p>
          <p className="text-muted">{entryNote(entry)}</p>
        </div>
        <p>
          {entry.paymentId
            ? 'Tagihan akan kembali belum dibayar dan kuitansinya batal.'
            : 'Catatan lama tetap terlihat, lalu dibuat catatan pembalik.'}
        </p>
        <Input label="Alasan pembatalan" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
        <FormError>{error}</FormError>
        <Button type="submit" variant="danger" size="lg" block loading={loading} disabled={!online}>
          Batalkan transaksi
        </Button>
      </form>
    </Dialog>
  );
}
