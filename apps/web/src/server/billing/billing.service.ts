import { HttpStatus } from '../http-status';
import { currentPeriod, jakartaToday, type AdminBill, type Bill, type NewBillsInput } from '@satu-rt/shared';
import { AppError } from '../database.error';
import { BillingRepository } from './billing.repository';

export class BillingService {
  constructor(private readonly repository: BillingRepository) {}

  /** The RT and the house always come from the session, never from the request. */
  async ownBills(user: { rtId: string; houseId: string | null }): Promise<Bill[]> {
    return user.houseId ? this.repository.listByHouse(user.rtId, user.houseId) : [];
  }

  overdue(rtId: string, now = new Date()): Promise<AdminBill[]> {
    return this.repository.listOverdue(rtId, jakartaToday(now));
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
  async addBills(actorId: string, { houseIds, periods, amount, kind }: NewBillsInput, now = new Date()) {
    const months = [...new Set(periods)].sort();
    if (months.some((month) => month > currentPeriod(now))) throw new AppError('FUTURE_PERIOD', HttpStatus.BAD_REQUEST);
    const chosen = [...new Set(houseIds)];
    const added = await this.repository.addBills(actorId, chosen, months, amount, kind);
    if (added === 0) throw new AppError('DUPLICATE_BILL', HttpStatus.CONFLICT);
    return { added, skipped: chosen.length * months.length - added };
  }
}
