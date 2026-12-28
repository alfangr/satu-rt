import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { cashPaymentSchema, qrisSchema, rejectSchema, submitPaymentSchema, uploadSchema } from '@satu-rt/shared';
import type { z } from 'zod';
import { CurrentUser, Roles } from '../auth/access.js';
import type { UserRecord } from '../auth/auth.repository.js';
import { AppError } from '../database.error.js';
import { PaymentsRepository } from './payments.repository.js';
import { PaymentsService } from './payments.service.js';

function parse<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) throw new AppError('INVALID_INPUT', HttpStatus.BAD_REQUEST);
  return result.data;
}

/** Resident routes. The house always comes from the session. */
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('options')
  options(@CurrentUser() user: UserRecord) {
    return this.payments.options(user);
  }

  @Get()
  async history(@CurrentUser() user: UserRecord) {
    return { payments: await this.payments.history(user) };
  }

  @Post('upload-url')
  uploadUrl(@CurrentUser() user: UserRecord, @Body() body: unknown) {
    return this.payments.proofUploadUrl(user, parse(uploadSchema, body).contentType);
  }

  @Post()
  submit(@CurrentUser() user: UserRecord, @Body() body: unknown) {
    return this.payments.submit(user, parse(submitPaymentSchema, body));
  }
}

@Roles('ADMIN')
@Controller('admin')
export class AdminPaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly repository: PaymentsRepository,
  ) {}

  @Get('payments')
  pending() {
    return this.repository.listPending();
  }

  @Get('payments/:id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.payments.detail(id);
  }

  @Post('payments/cash')
  cash(@CurrentUser() user: UserRecord, @Body() body: unknown) {
    return this.payments.recordCash(user.id, parse(cashPaymentSchema, body));
  }

  @Post('payments/:id/approve')
  @HttpCode(204)
  async approve(@CurrentUser() user: UserRecord, @Param('id', ParseUUIDPipe) id: string) {
    await this.payments.approve(user.id, id);
  }

  @Post('payments/:id/reject')
  @HttpCode(204)
  async reject(@CurrentUser() user: UserRecord, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    await this.payments.reject(user.id, id, parse(rejectSchema, body).reason);
  }

  @Get('houses/:id/payments')
  async ofHouse(@Param('id', ParseUUIDPipe) id: string) {
    return { payments: await this.repository.listByHouse(id) };
  }

  @Get('houses/:id/payable')
  payable(@Param('id', ParseUUIDPipe) id: string) {
    return this.payments.payableFor(id);
  }

  @Get('settings/qris')
  async qris() {
    return { url: await this.payments.qrisUrl() };
  }

  @Post('settings/qris-upload-url')
  qrisUploadUrl(@Body() body: unknown) {
    return this.payments.qrisUploadUrl(parse(uploadSchema, body).contentType);
  }

  @Put('settings/qris')
  @HttpCode(204)
  async saveQris(@CurrentUser() user: UserRecord, @Body() body: unknown) {
    await this.payments.saveQris(user.id, parse(qrisSchema, body).path);
  }
}
