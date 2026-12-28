import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { arrearSchema, periodSchema } from '@satu-rt/shared';
import { CurrentUser, Public, Roles } from '../auth/access.js';
import type { UserRecord } from '../auth/auth.repository.js';
import { AppError } from '../database.error.js';
import { BillingRepository } from './billing.repository.js';
import { BillingService } from './billing.service.js';
import { CronGuard } from './cron.guard.js';

@Controller('bills')
export class BillsController {
  constructor(private readonly billing: BillingService) {}

  @Get()
  async own(@CurrentUser() user: UserRecord) {
    return { bills: await this.billing.ownBills(user) };
  }
}

@Roles('ADMIN')
@Controller('admin/bills')
export class AdminBillsController {
  constructor(
    private readonly billing: BillingService,
    private readonly repository: BillingRepository,
  ) {}

  @Get('overdue')
  overdue() {
    return this.billing.overdue();
  }

  /** One month with `?period=YYYY-MM`, or a whole year with `?year=YYYY`. */
  @Get()
  list(@Query('period') period: unknown, @Query('year') year: unknown) {
    if (typeof year === 'string' && /^20\d{2}$/.test(year)) return this.repository.listByYear(year);
    const parsed = periodSchema.safeParse(period);
    if (!parsed.success) throw new AppError('INVALID_INPUT', HttpStatus.BAD_REQUEST);
    return this.repository.listByPeriod(parsed.data);
  }

  @Post()
  addArrear(@CurrentUser() user: UserRecord, @Body() body: unknown) {
    const input = arrearSchema.safeParse(body);
    if (!input.success) throw new AppError('INVALID_INPUT', HttpStatus.BAD_REQUEST);
    const { houseId, period, amount } = input.data;
    return this.billing.addArrear(user.id, houseId, period, amount);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: UserRecord, @Param('id', ParseUUIDPipe) id: string) {
    await this.billing.deleteBill(user.id, id);
  }
}

@Controller('cron')
export class CronController {
  constructor(private readonly billing: BillingService) {}

  /** No user session: access is granted by CRON_SECRET only. */
  @Public()
  @UseGuards(CronGuard)
  @Get('bills')
  issueBills() {
    return this.billing.issueCurrentBills();
  }
}
