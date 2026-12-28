import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { ROLES } from '../auth/access.js';
import type { StorageService } from '../storage.service.js';
import { AdminPaymentsController } from './payments.controller.js';
import type { PaymentsRepository } from './payments.repository.js';
import { PaymentsService } from './payments.service.js';

const resident = { id: 'user-1', houseId: 'house-1' };
const file = '6f9c1c52-2d1a-4a0e-9b0b-1d2f3a4b5c6d.jpg';
const input = { count: 1, expectedTotal: 100, idempotencyKey: 'key', method: 'QRIS' as const, proofPath: `house-1/${file}` };

function setup(info: { size: number; contentType: string } | null = { size: 1000, contentType: 'image/jpeg' }) {
  const repository = { create: vi.fn(async () => 'payment-1') };
  const storage = { info: vi.fn(async () => info), uploadUrl: vi.fn(async () => 'https://upload') };
  return {
    repository,
    storage,
    service: new PaymentsService(repository as unknown as PaymentsRepository, storage as unknown as StorageService),
  };
}

describe('payment submission', () => {
  it('takes the house from the session and the month from Jakarta time', async () => {
    const { repository, service } = setup();
    await service.submit(resident, input, new Date('2026-12-31T17:05:00Z'));
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ houseId: 'house-1', userId: 'user-1', currentPeriod: '2027-01' }),
    );
  });

  it('refuses a proof from another house or a made up path', async () => {
    const { repository, storage, service } = setup();
    for (const proofPath of [`house-2/${file}`, `house-1/../house-2/${file}`, 'house-1/x.jpg', file]) {
      await expect(service.submit(resident, { ...input, proofPath })).rejects.toMatchObject({ code: 'INVALID_PROOF' });
    }
    expect(storage.info).not.toHaveBeenCalled();
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('refuses a missing, oversized or non-image upload', async () => {
    for (const info of [null, { size: 6 * 1024 * 1024, contentType: 'image/jpeg' }, { size: 10, contentType: 'text/html' }]) {
      const { repository, service } = setup(info);
      await expect(service.submit(resident, input)).rejects.toMatchObject({ code: 'INVALID_PROOF' });
      expect(repository.create).not.toHaveBeenCalled();
    }
  });

  it('gives upload URLs inside the own house folder only', async () => {
    const { service } = setup();
    await expect(service.proofUploadUrl(resident, 'image/png')).resolves.toMatchObject({
      path: expect.stringMatching(/^house-1\/[0-9a-f-]{36}\.png$/),
    });
    await expect(service.proofUploadUrl({ id: 'user-2', houseId: null }, 'image/png'))
      .rejects.toMatchObject({ code: 'NO_HOUSE' });
  });

  it('keeps verification and cash behind the admin role', () => {
    expect(Reflect.getMetadata(ROLES, AdminPaymentsController)).toEqual(['ADMIN']);
  });
});
