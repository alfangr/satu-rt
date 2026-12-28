import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Redirect } from '@nestjs/common';
import { attachmentUploadSchema, cashEntrySchema, monthSchema, rejectSchema } from '@satu-rt/shared';
import type { z } from 'zod';
import { CurrentUser, Roles } from '../auth/access.js';
import type { UserRecord } from '../auth/auth.repository.js';
import { AppError } from '../database.error.js';
import { CashService } from './cash.service.js';

function parse<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) throw new AppError('INVALID_INPUT', HttpStatus.BAD_REQUEST);
  return result.data;
}

/** Read access for every signed-in user. */
@Controller('cash')
export class CashController {
  constructor(private readonly cash: CashService) {}

  @Get()
  month(@CurrentUser() user: UserRecord, @Query('month') month: unknown) {
    return this.cash.month(user.role, month === undefined ? undefined : parse(monthSchema, month));
  }

  /** Redirects to a short-lived link, so a plain link in the page can open the file. */
  @Get('entries/:id/attachment')
  @Redirect()
  attachment(@Param('id', ParseUUIDPipe) id: string) {
    return this.cash.attachmentUrl(id);
  }
}

@Roles('ADMIN')
@Controller('admin/cash')
export class AdminCashController {
  constructor(private readonly cash: CashService) {}

  @Post('upload-url')
  uploadUrl(@Body() body: unknown) {
    return this.cash.uploadUrl(parse(attachmentUploadSchema, body).contentType);
  }

  @Post()
  add(@CurrentUser() user: UserRecord, @Body() body: unknown) {
    return this.cash.add(user.id, parse(cashEntrySchema, body));
  }

  @Post(':id/reverse')
  @HttpCode(204)
  async reverse(@CurrentUser() user: UserRecord, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    await this.cash.reverse(user.id, id, parse(rejectSchema, body).reason);
  }
}
