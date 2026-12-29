import argon2 from 'argon2';
import { describe, expect, it, vi } from 'vitest';
import { unwrap } from '../database.error';
import type { AdminRepository } from './admin.repository';
import { AdminService } from './admin.service';

const input = { name: 'Sample', phone: '6281200000009', role: 'RESIDENT' as const, isActive: true };

function setup() {
  const repository = {
    findHouse: vi.fn(async () => ({ id: 'house-1' })),
    saveResident: vi.fn(async () => 'user-2'),
    resetPin: vi.fn(async () => {}),
  };
  return { repository, service: new AdminService(repository as unknown as AdminRepository) };
}

describe('residents', () => {
  it('creates a random initial PIN and stores only its hash', async () => {
    const { repository, service } = setup();
    const { initialPin } = await service.createResident({ id: 'admin-1', rtId: 'rt-1' }, 'house-1', input);
    expect(initialPin).toMatch(/^\d{6}$/);
    const target = (repository.saveResident.mock.calls[0] as unknown[])[1] as { pinHash: string };
    expect(await argon2.verify(target.pinHash, initialPin)).toBe(true);
  });

  it('stops admins from demoting, deactivating or resetting themselves', async () => {
    const { repository, service } = setup();
    await expect(service.updateResident('admin-1', 'admin-1', input)).rejects.toMatchObject({ code: 'SELF_CHANGE' });
    await expect(service.updateResident('admin-1', 'admin-1', { ...input, role: 'ADMIN', isActive: false }))
      .rejects.toMatchObject({ code: 'SELF_CHANGE' });
    await expect(service.resetPin('admin-1', 'admin-1')).rejects.toMatchObject({ code: 'SELF_CHANGE' });
    expect(repository.saveResident).not.toHaveBeenCalled();
    expect(repository.resetPin).not.toHaveBeenCalled();
  });
});

describe('database errors', () => {
  it('maps unique violations to codes', () => {
    const duplicate = (index: string) => () =>
      unwrap({ data: null, error: { code: '23505', message: `duplicate key "${index}"` } });
    expect(duplicate('houses_block_number_key')).toThrow(expect.objectContaining({ code: 'DUPLICATE_HOUSE' }));
    expect(duplicate('users_phone_key')).toThrow(expect.objectContaining({ code: 'DUPLICATE_PHONE' }));
  });
});
