import { HttpStatus } from '../http-status';
import type { ResidentInput } from '@satu-rt/shared';
import argon2 from 'argon2';
import { randomInt } from 'node:crypto';
import { AppError } from '../database.error';
import { AdminRepository } from './admin.repository';

/** Random initial PIN, shown to the admin once. */
async function createPin() {
  const pin = randomInt(0, 1_000_000).toString().padStart(6, '0');
  return { pin, pinHash: await argon2.hash(pin) };
}

export class AdminService {
  constructor(private readonly repository: AdminRepository) {}

  async createResident(actor: { id: string; rtId: string }, houseId: string, input: ResidentInput) {
    if (!(await this.repository.findHouse(actor.rtId, houseId))) throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
    const { pin, pinHash } = await createPin();
    const id = await this.repository.saveResident(actor.id, { id: null, houseId, pinHash }, input);
    return { id, initialPin: pin };
  }

  async updateResident(actorId: string, id: string, input: ResidentInput): Promise<void> {
    // Admins cannot lock themselves out, so at least one active admin always remains.
    if (id === actorId && (input.role !== 'ADMIN' || !input.isActive)) {
      throw new AppError('SELF_CHANGE', HttpStatus.CONFLICT);
    }
    await this.repository.saveResident(actorId, { id, houseId: null, pinHash: null }, input);
  }

  async resetPin(actorId: string, id: string) {
    if (id === actorId) throw new AppError('SELF_CHANGE', HttpStatus.CONFLICT);
    const { pin, pinHash } = await createPin();
    await this.repository.resetPin(actorId, id, pinHash);
    return { initialPin: pin };
  }
}
