'use client';

import { cashDelta, currentPeriod, formatPeriod, type CashEntry, type CashMonth, type LedgerType } from '@satu-rt/shared';
import {
  Button, CashList, cashMonthOptions, EmptyState, entryNote, entryTitle, ErrorState, formatDay, ListSkeleton, Money,
  Select, useResource, useToast,
} from '@satu-rt/ui';
import { clsx } from 'clsx';
import { useState } from 'react';
import { CashEntryForm, entryForms } from '../../../components/cash-entry-form';
import { PageHeader, Panel } from '../../../components/layout-parts';
import { ReverseForm } from '../../../components/reverse-form';
import { useIsWide } from '../../../components/use-is-wide';

function Actions({ entry, onReverse }: { entry: CashEntry; onReverse: () => void }) {
  const link = 'inline-flex min-h-11 items-center font-semibold underline';
  return (
    <span className="flex flex-wrap gap-x-4">
      {entry.hasAttachment && (
        <a href={`/api/cash/entries/${entry.id}/attachment`} target="_blank" rel="noreferrer" className={clsx(link, 'text-primary')}>
          Lihat nota
        </a>
      )}
      {entry.paymentId && !entry.isReversal && (
        <a href={`/api/receipts/${entry.paymentId}`} target="_blank" rel="noreferrer" className={clsx(link, 'text-primary')}>
          Kuitansi
        </a>
      )}
      {!entry.isReversal && !entry.reversed && (
        <button type="button" onClick={onReverse} className={clsx(link, 'cursor-pointer text-overdue')}>
          Batalkan
        </button>
      )}
    </span>
  );
}

/** A cash book page: money in, money out and the balance after each line. */
function Book({ data, onReverse }: { data: CashMonth; onReverse: (entry: CashEntry) => void }) {
  let balance = data.startBalance;
  const rows = data.entries.map((entry) => ({ entry, balance: (balance += cashDelta(entry)) }));
  const number = 'py-2 pl-3 text-right whitespace-nowrap tabular-nums';
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="border-b border-line">
          <th scope="col" className="py-2 pr-3">Tanggal</th>
          <th scope="col" className="py-2">Uraian</th>
          <th scope="col" className={number}>Masuk</th>
          <th scope="col" className={number}>Keluar</th>
          <th scope="col" className={number}>Saldo</th>
        </tr>
      </thead>
      <tbody>
        <tr className="border-b border-line text-muted">
          <td />
          <td className="py-3">Saldo awal bulan</td>
          <td />
          <td />
          <td className={number}><Money amount={data.startBalance} /></td>
        </tr>
        {rows.map(({ entry, balance }) => (
          <tr key={entry.id} className="border-b border-line align-top">
            <td className="py-2 pr-3 whitespace-nowrap">{formatDay(entry.date)}</td>
            <td className="py-2">
              <p className={clsx('font-semibold break-words', entry.reversed && 'line-through')}>{entryTitle(entry)}</p>
              <p className="text-muted">
                {entryNote(entry)}
                {entry.reversed && ', dibatalkan'}
              </p>
              <p className="text-muted">Dicatat {entry.recordedBy}</p>
              <Actions entry={entry} onReverse={() => onReverse(entry)} />
            </td>
            <td className={number}>{entry.type !== 'EXPENSE' && <Money amount={entry.amount} />}</td>
            <td className={number}>{entry.type === 'EXPENSE' && <Money amount={entry.amount} />}</td>
            <td className={clsx(number, 'font-bold')}><Money amount={balance} /></td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td />
          <th scope="row" className="py-3">Jumlah bulan ini</th>
          <td className={clsx(number, 'font-bold')}><Money amount={data.income} /></td>
          <td className={clsx(number, 'font-bold')}><Money amount={data.expense} /></td>
          <td className={clsx(number, 'font-bold')}><Money amount={balance} /></td>
        </tr>
      </tfoot>
    </table>
  );
}

export default function CashPage() {
  const toast = useToast();
  const wide = useIsWide();
  const [month, setMonth] = useState(currentPeriod());
  const { data, failed, reload } = useResource<CashMonth>(`/cash?month=${month}`);
  const [adding, setAdding] = useState<LedgerType>();
  const [reversing, setReversing] = useState<CashEntry>();
  const saved = (message: string) => {
    setAdding(undefined);
    setReversing(undefined);
    toast.success(message);
    void reload();
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Kas"
        actions={
          <>
            {data && !data.hasOpening && (
              <Button variant="secondary" onClick={() => setAdding('OPENING')}>Isi saldo awal</Button>
            )}
            <Button variant="secondary" onClick={() => setAdding('INCOME')}>Catat pemasukan</Button>
            <Button onClick={() => setAdding('EXPENSE')}>Catat pengeluaran</Button>
          </>
        }
      />
      {failed && <ErrorState onRetry={reload} />}
      {!data && !failed && <ListSkeleton rows={4} />}
      {data && (
        <p>
          <span className="block text-muted">Saldo kas sekarang</span>
          <Money amount={data.balance} className="text-3xl font-bold" />
        </p>
      )}
      <div className="max-w-xs">
        <Select label="Bulan" value={month} options={cashMonthOptions()} onChange={(e) => setMonth(e.target.value)} />
      </div>
      {data && (
        <Panel>
          {!wide && (
            <dl className="grid grid-cols-[1fr_auto] gap-x-3">
              <dt>Saldo awal bulan</dt>
              <dd className="text-right"><Money amount={data.startBalance} /></dd>
              <dt>Masuk</dt>
              <dd className="text-right"><Money amount={data.income} /></dd>
              <dt>Keluar</dt>
              <dd className="text-right"><Money amount={data.expense} /></dd>
              <dt className="font-bold">Saldo akhir bulan</dt>
              <dd className="text-right font-bold"><Money amount={data.startBalance + data.income - data.expense} /></dd>
            </dl>
          )}
          {data.entries.length === 0 ? (
            <EmptyState title="Belum ada transaksi" description={`Tidak ada catatan kas di ${formatPeriod(month)}.`} />
          ) : wide ? (
            <Book data={data} onReverse={setReversing} />
          ) : (
            <CashList
              entries={data.entries}
              actions={(entry) => <Actions entry={entry} onReverse={() => setReversing(entry)} />}
            />
          )}
        </Panel>
      )}
      {adding && <CashEntryForm type={adding} onClose={() => setAdding(undefined)} onSaved={() => saved(entryForms[adding].done)} />}
      {reversing && (
        <ReverseForm entry={reversing} onClose={() => setReversing(undefined)} onSaved={() => saved('Transaksi dibatalkan')} />
      )}
    </div>
  );
}
