import { HttpStatus, Injectable } from '@nestjs/common';
import { currentPeriod, jakartaToday, type AdminBill, type Bill } from '@satu-rt/shared';
import { AppError } from '../database.error.js';
import { BillingRepository } from './billing.repository.js';

@Injectable()
export class BillingService {
  constructor(private readonly repository: BillingRepository) {}

  /** The house always comes from the session, never from the request. */
  async ownBills(user: { houseId: string | null }): Promise<Bill[]> {
    return user.houseId ? this.repository.listByHouse(user.houseId) : [];
  }

  overdue(now = new Date()): Promise<AdminBill[]> {
    return this.repository.listOverdue(jakartaToday(now));
  }

  async issueCurrentBills(now = new Date()) {
    const period = currentPeriod(now);
    return { period, created: await this.repository.generate(period) };
  }

  /** The database allows only unpaid bills of past months. */
  deleteBill(actorId: string, billId: string, now = new Date()) {
    return this.repository.deleteBill(actorId, billId, currentPeriod(now));
  }

  /** Future months are only billed by the monthly job or by paying in advance. */
  async addArrear(actorId: string, houseId: string, period: string, amount: number, now = new Date()) {
    if (period > currentPeriod(now)) throw new AppError('FUTURE_PERIOD', HttpStatus.BAD_REQUEST);
    return { id: await this.repository.addBill(actorId, houseId, period, amount) };
  }
}
