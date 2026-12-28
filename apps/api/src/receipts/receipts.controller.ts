import { Controller, Get, Param, ParseUUIDPipe, StreamableFile } from '@nestjs/common';
import { CurrentUser } from '../auth/access.js';
import type { UserRecord } from '../auth/auth.repository.js';
import { ReceiptsService } from './receipts.service.js';

@Controller('receipts')
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  @Get(':paymentId')
  async pdf(@CurrentUser() user: UserRecord, @Param('paymentId', ParseUUIDPipe) paymentId: string) {
    const { number, bytes } = await this.receipts.pdf(user, paymentId);
    return new StreamableFile(bytes, { type: 'application/pdf', disposition: `inline; filename="${number}.pdf"` });
  }
}
