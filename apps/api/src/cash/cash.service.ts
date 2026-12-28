import { HttpStatus, Injectable } from '@nestjs/common';
import { attachmentTypes, currentPeriod, jakartaToday, MAX_ATTACHMENT_BYTES, type CashMonth, type LedgerType } from '@satu-rt/shared';
import { randomUUID } from 'node:crypto';
import { AppError } from '../database.error.js';
import { StorageService } from '../storage.service.js';
import { CashRepository } from './cash.repository.js';

const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' } as const;
const FOLDER = 'expenses';
const URL_SECONDS = 5 * 60;

type EntryInput = {
  type: LedgerType;
  category: string;
  description: string;
  amount: number;
  date: string;
  attachmentPath?: string;
  idempotencyKey: string;
};

@Injectable()
export class CashService {
  constructor(
    private readonly repository: CashRepository,
    private readonly storage: StorageService,
  ) {}

  /** Everyone sees the cash book. Who recorded an entry is for admins. */
  async month(role: 'ADMIN' | 'RESIDENT', month: string | undefined, now = new Date()): Promise<CashMonth> {
    const result = await this.repository.month(month ?? currentPeriod(now));
    if (role === 'ADMIN') return result;
    const entries = result.entries.map((entry) => ({ ...entry, recordedBy: undefined }));
    return { ...result, entries };
  }

  async uploadUrl(contentType: (typeof attachmentTypes)[number]) {
    const path = `${FOLDER}/${randomUUID()}.${extensions[contentType]}`;
    return { path, url: await this.storage.uploadUrl('attachments', path) };
  }

  async add(actorId: string, input: EntryInput, now = new Date()) {
    const { attachmentPath, ...entry } = input;
    if (attachmentPath) await this.assertAttachment(attachmentPath);
    const id = await this.repository.add({
      ...entry,
      actorId,
      today: jakartaToday(now),
      attachmentPath: attachmentPath ?? null,
    });
    return { id };
  }

  reverse(actorId: string, entryId: string, reason: string, now = new Date()) {
    return this.repository.reverse(actorId, entryId, reason, jakartaToday(now));
  }

  async attachmentUrl(entryId: string) {
    const path = await this.repository.attachmentPath(entryId);
    const url = path ? await this.storage.readUrl('attachments', path, URL_SECONDS) : null;
    if (!url) throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
    return { url };
  }

  private async assertAttachment(path: string) {
    const valid = /^expenses\/[0-9a-f-]{36}\.(jpg|png|pdf)$/.test(path);
    const info = valid ? await this.storage.info('attachments', path) : null;
    if (!info || info.size === 0 || info.size > MAX_ATTACHMENT_BYTES || !attachmentTypes.some((type) => type === info.contentType)) {
      throw new AppError('INVALID_ATTACHMENT', HttpStatus.BAD_REQUEST);
    }
  }
}
