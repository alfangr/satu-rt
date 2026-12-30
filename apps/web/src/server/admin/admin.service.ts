import { HttpStatus } from '../http-status';
import type { ImportResult, ImportRow, ResidentInput } from '@satu-rt/shared';
import { AppError } from '../database.error';
import { createPin } from '../pin';
import { AdminRepository } from './admin.repository';

export class AdminService {
  constructor(private readonly repository: AdminRepository) {}

  async createResident(actor: { id: string; rtId: string }, houseId: string, input: ResidentInput) {
    if (!(await this.repository.findHouse(actor.rtId, houseId))) throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
    const { pin, pinHash } = await createPin();
    const id = await this.repository.saveResident(actor.id, { id: null, houseId, pinHash }, input);
    return { id, initialPin: pin };
  }

  async importResidents(actorId: string, rows: ImportRow[]): Promise<ImportResult> {
    const prepared: { row: ImportRow; pin: string; pinHash: string }[] = [];
    // Hashing is heavy on purpose, so a few at a time.
    for (let start = 0; start < rows.length; start += 4) {
      prepared.push(...(await Promise.all(rows.slice(start, start + 4).map(async (row) => ({ row, ...(await createPin()) })))));
    }
    const added = new Set(
      await this.repository.importResidents(actorId, prepared.map(({ row, pinHash }) => ({ ...row, pinHash }))),
    );
    const result: ImportResult = { added: [], skipped: [] };
    for (const { row, pin } of prepared) {
      // A number listed twice is added once.
      if (added.delete(row.phone)) result.added.push({ ...row, initialPin: pin });
      else result.skipped.push(row);
    }
    return result;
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
