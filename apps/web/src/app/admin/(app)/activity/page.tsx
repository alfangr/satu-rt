'use client';

import type { ActivityEntry, ActivityFilter, ActivityPage } from '@satu-rt/shared';
import { api, Button, EmptyState, ErrorState, ListSkeleton, Select } from '@satu-rt/ui';
import { useCallback, useEffect, useState } from 'react';
import { activityDetails, activityTitle } from '@/components/admin/activity-text';
import { PageHeader, Panel } from '@/components/admin/layout-parts';

const filters: { value: ActivityFilter; label: string }[] = [
  { value: 'all', label: 'Semua aktivitas' },
  { value: 'payments', label: 'Verifikasi pembayaran' },
  { value: 'cash', label: 'Kas' },
  { value: 'bills', label: 'Tagihan' },
  { value: 'people', label: 'Warga dan rumah' },
  { value: 'settings', label: 'Pengaturan' },
  { value: 'login', label: 'Masuk dan ganti PIN' },
];

const zone = 'Asia/Jakarta';
const dayName = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: zone });
const time = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: zone });

/** Continues the sentence after the name, keeping RT and QRIS as they are. */
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function Log({ filter }: { filter: ActivityFilter }) {
  const [entries, setEntries] = useState<ActivityEntry[]>();
  const [next, setNext] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (before?: string) => {
      setFailed(false);
      setLoading(true);
      const query = new URLSearchParams({ filter, ...(before && { before }) });
      const result = await api<ActivityPage>(`/admin/activity?${query}`);
      setLoading(false);
      if (!result.data) return setFailed(true);
      const { entries: page, next: cursor } = result.data;
      setEntries((old) => (before && old ? [...old, ...page] : page));
      setNext(cursor);
    },
    [filter],
  );

  useEffect(() => {
    void load();
  }, [load]);

  if (failed && !entries) return <ErrorState onRetry={() => void load()} />;
  if (!entries) return <ListSkeleton rows={5} />;
  if (entries.length === 0) {
    return <EmptyState title="Belum ada aktivitas" description="Tindakan pengurus tercatat di sini." />;
  }
  const days = [...new Set(entries.map((entry) => dayName.format(new Date(entry.at))))];
  return (
    <>
      {days.map((day) => (
        <section key={day} className="flex flex-col gap-1">
          <h2 className="text-lg font-bold">{day}</h2>
          <ul aria-label={day} className="divide-y divide-line">
            {entries
              .filter((entry) => dayName.format(new Date(entry.at)) === day)
              .map((entry) => (
                <li key={entry.id} className="flex gap-4 py-3">
                  <time dateTime={entry.at} className="w-12 shrink-0 text-muted">
                    {time.format(new Date(entry.at))}
                  </time>
                  <div className="min-w-0 break-words">
                    <p>
                      <span className="font-bold">{entry.actor.role === 'SUPERADMIN' ? 'Pengelola aplikasi' : entry.actor.name}</span>{' '}
                      <span>{lowerFirst(activityTitle(entry))}</span>
                    </p>
                    {activityDetails(entry).map((line, index) => (
                      <p key={index} className="text-muted">
                        {line}
                      </p>
                    ))}
                  </div>
                </li>
              ))}
          </ul>
        </section>
      ))}
      {failed && <ErrorState onRetry={() => void load(next ?? undefined)} />}
      {next && (
        <Button variant="secondary" loading={loading} onClick={() => void load(next)}>
          Tampilkan yang lebih lama
        </Button>
      )}
    </>
  );
}

export default function ActivityLogPage() {
  const [filter, setFilter] = useState<ActivityFilter>('all');
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Aktivitas" description="Siapa mengerjakan apa, dari yang terbaru. Catatan ini tidak bisa diubah." />
      <div className="max-w-xs">
        <Select label="Tampilkan" value={filter} options={filters} onChange={(value) => setFilter(value as ActivityFilter)} />
      </div>
      <Panel>
        <Log key={filter} filter={filter} />
      </Panel>
    </div>
  );
}
