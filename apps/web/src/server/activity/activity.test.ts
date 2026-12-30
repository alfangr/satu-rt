import { describe, expect, it, vi } from 'vitest';
import type { ActivityRepository, LogRow } from './activity.repository';
import { ActivityService, PAGE_ROWS } from './activity.service';

const row = (id: number, at: string, data: Record<string, unknown> = {}): LogRow => ({
  id: `log-${id}`, action: 'CREATE', entity: 'bill', entityId: `bill-${id}`, data, at, actor: { name: 'Admin', role: 'ADMIN' },
});
const service = (rows: LogRow[]) =>
  new ActivityService({ list: vi.fn(async () => rows), describe: vi.fn(async () => new Map()) } as unknown as ActivityRepository);

describe('activity', () => {
  it('shows one action on many things as one entry', async () => {
    const data = { period: '2026-12-01', amount: 5, kind: 'EXTRA' };
    const page = await service(Array.from({ length: 8 }, (_, id) => row(id, 't2', data)).concat(row(9, 't1'))).page('rt', 'all');
    expect(page.entries.map((entry) => entry.count)).toEqual([8, 1]);
    expect(page.entries[0]!.subjects).toHaveLength(5);
    expect(page.entries[0]!.subjects[0]).toEqual({ months: [{ period: '2026-12', kind: 'EXTRA' }], amount: 5 });
    expect(page.next).toBeNull();
  });

  it('never splits one action over two pages', async () => {
    const rows = Array.from({ length: PAGE_ROWS }, (_, id) => row(id, id < PAGE_ROWS - 3 ? 't2' : 't1'));
    const page = await service(rows).page('rt', 'all');
    expect(page.entries).toHaveLength(1);
    expect(page.next).toBe('t2');
  });
});
