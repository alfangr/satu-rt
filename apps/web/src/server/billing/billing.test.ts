import { afterEach, describe, expect, it, vi } from 'vitest';
import { assertCronSecret } from '../cron';
import type { BillingRepository } from './billing.repository';
import { BillingService } from './billing.service';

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

  it('reads only the signed-in house of the signed-in RT', async () => {
    const { repository, service } = setup();
    await service.ownBills({ rtId: 'rt-1', houseId: 'house-1' });
    expect(repository.listByHouse).toHaveBeenCalledWith('rt-1', 'house-1');
    await expect(service.ownBills({ rtId: 'rt-1', houseId: null })).resolves.toEqual([]);
    expect(repository.listByHouse).toHaveBeenCalledTimes(1);
  });
});

describe('cron secret', () => {
  const original = process.env.CRON_SECRET;
  afterEach(() => {
    process.env.CRON_SECRET = original;
  });

  const run = (authorization?: string) => assertCronSecret(authorization ?? null);

  it('accepts only the exact bearer token', () => {
    process.env.CRON_SECRET = 'local-cron-secret-123';
    expect(() => run('Bearer local-cron-secret-123')).not.toThrow();
    for (const header of [undefined, 'Bearer wrong', 'local-cron-secret-123']) expect(() => run(header)).toThrow();
  });

  it('stays closed when the secret is not set', () => {
    delete process.env.CRON_SECRET;
    expect(() => run('Bearer undefined')).toThrow();
  });
});
