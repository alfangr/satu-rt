'use client';

import { importColumns, importExamples, parseResidentSheet, type ImportResult, type ImportRow, type SheetError } from '@satu-rt/shared';
import { api, Button, Dialog, errorMessages, List, ListItem, useOnline } from '@satu-rt/ui';
import { useState, type ChangeEvent } from 'react';
import { FormError } from './forms';

// The spreadsheet libraries are loaded only when used.
async function download(name: string, rows: string[][]) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const data = rows.map((row, index) => row.map((value) => ({ value, type: String, fontWeight: index ? undefined : ('bold' as const) })));
  await writeXlsxFile(data, { columns: [{ width: 8 }, { width: 8 }, { width: 28 }, { width: 18 }, { width: 10 }] }).toFile(name);
}

const house = (row: ImportRow) => `Blok ${row.block} No. ${row.number}`;
const local = (phone: string) => `0${phone.slice(2)}`;

function Done({ result, saved, warned, onSaved, onClose }: {
  result: ImportResult;
  saved: boolean;
  /** The admin tried to close before downloading. */
  warned: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <p>
        {result.added.length} warga ditambahkan
        {result.skipped.length > 0 && `, ${result.skipped.length} dilewati karena nomor HP sudah terdaftar`}.
      </p>
      {result.added.length > 0 && (
        <>
          <p className="font-semibold">Unduh PIN awal sekarang. Setelah jendela ini ditutup, PIN tidak bisa dilihat lagi.</p>
          <Button
            size="lg"
            onClick={async () => {
              await download('pin-awal-warga.xlsx', [
                [...importColumns, 'PIN awal'],
                ...result.added.map((row) => [row.block, row.number, row.name, local(row.phone), row.initialPin]),
              ]);
              onSaved();
            }}
          >
            Unduh daftar PIN
          </Button>
        </>
      )}
      {result.skipped.length > 0 && (
        <List label="Dilewati">
          {result.skipped.map((row) => (
            <ListItem key={row.phone} title={row.name} description={`${house(row)}, ${local(row.phone)}`} />
          ))}
        </List>
      )}
      {warned && !saved && <FormError>Unduh daftar PIN dulu sebelum menutup.</FormError>}
      <Button variant="secondary" disabled={!saved} onClick={onClose}>
        Selesai
      </Button>
    </div>
  );
}

export function ImportResidents({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [sheet, setSheet] = useState<{ rows: ImportRow[]; errors: SheetError[] }>();
  const [result, setResult] = useState<ImportResult>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [warned, setWarned] = useState(false);
  const online = useOnline();
  const ready = sheet && sheet.errors.length === 0;

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setError(undefined);
    setSheet(undefined);
    if (!file) return;
    try {
      const { readSheet } = await import('read-excel-file/browser');
      setSheet(parseResidentSheet(await readSheet(file)));
    } catch {
      setError('File tidak bisa dibaca. Pastikan file Excel (.xlsx).');
    }
  }

  async function send() {
    if (!ready) return;
    setLoading(true);
    setError(undefined);
    const response = await api<ImportResult>('/admin/residents/import', { rows: sheet.rows });
    setLoading(false);
    if (!response.data) return setError(errorMessages[response.code]);
    setResult(response.data);
    onImported();
  }

  // The PIN list is shown once, so it cannot be closed away before it is downloaded.
  const mustDownload = !!result?.added.length && !saved;

  return (
    <Dialog open onClose={mustDownload ? () => setWarned(true) : onClose} title="Impor warga dari Excel">
      {result ? (
        <Done result={result} saved={!mustDownload} warned={warned} onSaved={() => setSaved(true)} onClose={onClose} />
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-muted">
            Satu baris untuk satu warga. Rumah yang belum ada dibuat otomatis. Tiga baris contoh di template tidak ikut diimpor. Pengurus ditambahkan satu per satu, tidak lewat sini.
          </p>
          <Button variant="secondary" onClick={() => download('template-warga.xlsx', [[...importColumns], ...importExamples])}>
            Unduh template
          </Button>
          <label className="flex flex-col gap-1 font-semibold">
            File Excel
            <input type="file" accept=".xlsx" onChange={read} className="min-h-12 font-normal" />
          </label>
          {sheet && sheet.errors.length > 0 && (
            <div role="alert" className="rounded-control bg-overdue-bg px-3 py-2 text-overdue">
              <p className="font-semibold">Perbaiki file lalu pilih lagi.</p>
              <ul>
                {sheet.errors.slice(0, 20).map((item) => (
                  <li key={`${item.row} ${item.message}`}>{item.row ? `Baris ${item.row}: ${item.message}` : item.message}</li>
                ))}
              </ul>
              {sheet.errors.length > 20 && <p>Dan {sheet.errors.length - 20} baris lainnya.</p>}
            </div>
          )}
          {ready && (
            <div className="max-h-56 overflow-y-auto">
              <List label="Warga yang akan diimpor">
                {sheet.rows.map((row) => (
                  <ListItem key={row.phone} title={row.name} description={`${house(row)}, ${local(row.phone)}`} />
                ))}
              </List>
            </div>
          )}
          <FormError>{error}</FormError>
          <Button size="lg" block disabled={!ready || !online} loading={loading} onClick={send}>
            {ready ? `Impor ${sheet.rows.length} warga` : 'Impor'}
          </Button>
        </div>
      )}
    </Dialog>
  );
}
