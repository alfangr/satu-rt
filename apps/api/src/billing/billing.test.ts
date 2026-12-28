import 'reflect-metadata';
import type { ExecutionContext } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IS_PUBLIC, ROLES } from '../auth/access.js';
import { AdminBillsController, BillsController } from './billing.controller.js';
import type { BillingRepository } from './billing.repository.js';
import { BillingService } from './billing.service.js';
import { CronGuard } from './cron.guard.js';

function setup() {
  const repository = {
    listByHouse: vi.fn(async () => []),
    listOverdue: vi.fn(async () => []),
    generate: vi.fn(async () => 3),
    addBill: vi.fn(async () => 'bill-1'),
  };
  return { repository, service: new BillingService(repository as unknown as BillingRepository) };
}

describe('billing', () => {
  const newYearInJakarta = new Date('2026-12-31T17:05:00Z');

  it('issues bills for the Jakarta month, not the UTC month', async () => {
    const { repository, service } = setup();
    await expect(service.issueCurrentBills(newYearInJakarta)).resolves.toEqual({ period: '2027-01', created: 3 });
    expect(repository.generate).toHaveBeenCalledWith('2027-01');
  });

  it('accepts arrears up to the current month only', async () => {
    const { repository, service } = setup();
    await expect(service.addArrear('admin-1', 'house-1', '2027-02', 1, newYearInJakarta))
      .rejects.toMatchObject({ code: 'FUTURE_PERIOD' });
    await expect(service.addArrear('admin-1', 'house-1', '2027-01', 1, newYearInJakarta)).resolves.toEqual({ id: 'bill-1' });
    expect(repository.addBill).toHaveBeenCalledTimes(1);
  });

  it('reads only the signed-in house', async () => {
    const { repository, service } = setup();
    await service.ownBills({ houseId: 'house-1' });
    expect(repository.listByHouse).toHaveBeenCalledWith('house-1');
    await expect(service.ownBills({ houseId: null })).resolves.toEqual([]);
    expect(repository.listByHouse).toHaveBeenCalledTimes(1);
  });

  it('keeps all houses behind the admin role and resident bills behind a session', () => {
    expect(Reflect.getMetadata(ROLES, AdminBillsController)).toEqual(['ADMIN']);
    expect(Reflect.getMetadata(IS_PUBLIC, BillsController)).toBeUndefined();
  });
});

describe('cron secret', () => {
  const original = process.env.CRON_SECRET;
  afterEach(() => {
    process.env.CRON_SECRET = original;
  });

  const run = (authorization?: string) =>
    new CronGuard().canActivate({
      switchToHttp: () => ({ getRequest: () => ({ headers: { authorization } }) }),
    } as unknown as ExecutionContext);

  it('accepts only the exact bearer token', () => {
    process.env.CRON_SECRET = 'local-cron-secret-123';
    expect(run('Bearer local-cron-secret-123')).toBe(true);
    for (const header of [undefined, 'Bearer wrong', 'local-cron-secret-123']) expect(() => run(header)).toThrow();
  });

  it('stays closed when the secret is not set', () => {
    delete process.env.CRON_SECRET;
    expect(() => run('Bearer undefined')).toThrow();
  });
});
