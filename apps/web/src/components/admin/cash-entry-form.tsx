'use client';

import {
  attachmentTypes, cashEntrySchema, expenseCategories, incomeCategories, jakartaToday, MAX_ATTACHMENT_BYTES,
  type LedgerType,
} from '@satu-rt/shared';
import {
  api, Button, compressImage, Dialog, errorMessages, Input, newKey, ProgressBar, Select, uploadFile, useOnline,
} from '@satu-rt/ui';
import { useState, type FormEvent } from 'react';
import { fieldErrors, FormError } from './forms';

export const entryForms = {
  OPENING: { title: 'Isi saldo awal', categories: { OPENING: 'Saldo awal' }, done: 'Saldo awal disimpan' },
  INCOME: { title: 'Catat pemasukan', categories: incomeCategories, done: 'Pemasukan dicatat' },
  EXPENSE: { title: 'Catat pengeluaran', categories: expenseCategories, done: 'Pengeluaran dicatat' },
};

export function CashEntryForm({ type, onClose, onSaved }: { type: LedgerType; onClose: () => void; onSaved: () => void }) {
  const form = entryForms[type];
  const options = Object.entries(form.categories).map(([value, label]) => ({ value, label: label as string }));
  const [category, setCategory] = useState(options[0]!.value);
  const [description, setDescription] = useState(type === 'OPENING' ? 'Saldo kas awal' : '');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(jakartaToday());
  const [file, setFile] = useState<Blob>();
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [progress, setProgress] = useState<number>();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [idempotencyKey] = useState(newKey);
  const online = useOnline();

  async function pick(picked: File | undefined) {
    setErrors({});
    setFile(undefined);
    if (!picked) return;
    try {
      // Photos are shrunk; a PDF is sent as it is.
      const ready = picked.type === 'application/pdf' ? picked : await compressImage(picked);
      if (ready.size > MAX_ATTACHMENT_BYTES) throw new Error('too large');
      setFile(ready);
    } catch {
      setErrors({ file: errorMessages.INVALID_ATTACHMENT });
    }
  }

  const values = { type, category, description, amount: Number(amount), date, idempotencyKey };

  function fail(message: string) {
    setLoading(false);
    setProgress(undefined);
    setConfirming(false);
    setErrors({ form: message });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = cashEntrySchema.safeParse(values);
    if (!input.success) return setErrors(fieldErrors(input.error.issues));
    setErrors({});
    if (!confirming) return setConfirming(true);
    setLoading(true);
    let attachmentPath: string | undefined;
    if (file) {
      const upload = await api<{ url: string; path: string }>('/admin/cash/upload-url', { contentType: file.type });
      if (!upload.data) return fail(errorMessages[upload.code]);
      setProgress(0);
      if (!(await uploadFile(upload.data.url, file, setProgress))) return fail('Lampiran gagal diunggah. Coba lagi.');
      attachmentPath = upload.data.path;
    }
    const result = await api('/admin/cash', { ...values, attachmentPath });
    if (!result.code) return onSaved();
    fail(errorMessages[result.code]);
  }

  return (
    <Dialog open onClose={onClose} title={form.title}>
      <form onSubmit={submit} noValidate onChange={() => setConfirming(false)} className="flex flex-col gap-4">
        {type !== 'OPENING' && (
          <Select label="Kategori" value={category} options={options} error={errors.category} onChange={(e) => setCategory(e.target.value)} />
        )}
        <Input label="Keterangan" value={description} maxLength={120} error={errors.description} onChange={(e) => setDescription(e.target.value)} />
        <Input
          label="Nominal (Rp)"
          inputMode="numeric"
          value={amount}
          error={errors.amount}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
        />
        <Input label="Tanggal" type="date" value={date} max={jakartaToday()} error={errors.date} onChange={(e) => setDate(e.target.value)} />
        {type === 'EXPENSE' && (
          <Input
            label="Nota (boleh dikosongkan)"
            type="file"
            accept={attachmentTypes.join(',')}
            hint="JPG, PNG, atau PDF. Semua warga bisa melihatnya."
            error={errors.file}
            className="py-2"
            onChange={(e) => void pick(e.target.files?.[0])}
          />
        )}
        {progress !== undefined && <ProgressBar fraction={progress} />}
        <FormError>{errors.form}</FormError>
        {confirming && <p>Catatan kas tidak bisa diubah atau dihapus. Sudah benar?</p>}
        <Button type="submit" size="lg" block loading={loading} disabled={!online}>
          {confirming ? 'Ya, simpan' : 'Simpan'}
        </Button>
      </form>
    </Dialog>
  );
}
