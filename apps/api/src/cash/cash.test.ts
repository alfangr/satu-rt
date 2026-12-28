import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { IS_PUBLIC, ROLES } from '../auth/access.js';
import type { StorageService } from '../storage.service.js';
import { AdminCashController, CashController } from './cash.controller.js';
import type { CashRepository } from './cash.repository.js';
import { CashService } from './cash.service.js';

const month = { balance: 1, startBalance: 0, income: 1, expense: 0, hasOpening: false, entries: [{ id: 'e', recordedBy: 'Admin' }] };
const entry = { type: 'EXPENSE' as const, category: 'OTHER', description: 'Sapu', amount: 1, date: '2026-12-29', idempotencyKey: 'k' };

function setup(info: { size: number; contentType: string } | null = { size: 10, contentType: 'application/pdf' }) {
  const repository = { month: vi.fn(async () => month), add: vi.fn(async () => 'entry-1') };
  const storage = { info: vi.fn(async () => info) };
  return {
    repository,
    service: new CashService(repository as unknown as CashRepository, storage as unknown as StorageService),
  };
}

describe('cash book', () => {
  it('hides who recorded an entry from residents', async () => {
    const { service } = setup();
    expect((await service.month('RESIDENT', '2026-12')).entries[0]).toHaveProperty('recordedBy', undefined);
    expect((await service.month('ADMIN', '2026-12')).entries[0]).toHaveProperty('recordedBy');
  });

  it('uses the Jakarta month and date', async () => {
    const { repository, service } = setup();
    const newYear = new Date('2026-12-31T17:05:00Z');
    await service.month('ADMIN', undefined, newYear);
    expect(repository.month).toHaveBeenCalledWith('2027-01');
    await service.add('admin-1', entry, newYear);
    expect(repository.add).toHaveBeenCalledWith(expect.objectContaining({ today: '2027-01-01', attachmentPath: null }));
  });

  it('refuses an attachment outside its folder, missing or of another type', async () => {
    const good = 'expenses/6f9c1c52-2d1a-4a0e-9b0b-1d2f3a4b5c6d.pdf';
    for (const [path, info] of [
      ['../proofs/x.pdf', { size: 1, contentType: 'application/pdf' }],
      [good, null],
      [good, { size: 1, contentType: 'text/html' }],
    ] as const) {
      const { repository, service } = setup(info);
      await expect(service.add('admin-1', { ...entry, attachmentPath: path })).rejects.toMatchObject({ code: 'INVALID_ATTACHMENT' });
      expect(repository.add).not.toHaveBeenCalled();
    }
  });

  it('lets every session read and only admins write', () => {
    expect(Reflect.getMetadata(ROLES, AdminCashController)).toEqual(['ADMIN']);
    expect(Reflect.getMetadata(ROLES, CashController)).toBeUndefined();
    expect(Reflect.getMetadata(IS_PUBLIC, CashController)).toBeUndefined();
  });
});
