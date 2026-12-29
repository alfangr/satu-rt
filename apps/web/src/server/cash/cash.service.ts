import { HttpStatus } from '../http-status';
import { attachmentTypes, currentPeriod, jakartaToday, MAX_ATTACHMENT_BYTES, type CashMonth, type LedgerType, type Role } from '@satu-rt/shared';
import { randomUUID } from 'node:crypto';
import { AppError } from '../database.error';
import { StorageService } from '../storage.service';
import { CashRepository } from './cash.repository';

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

export class CashService {
  constructor(
    private readonly repository: CashRepository,
    private readonly storage: StorageService,
  ) {}

  /** Everyone sees the cash book. Who recorded an entry is for admins. */
  async month(user: { rtId: string; role: Role }, month: string | undefined, now = new Date()): Promise<CashMonth> {
    const result = await this.repository.month(user.rtId, month ?? currentPeriod(now));
    if (user.role === 'ADMIN') return result;
    const entries = result.entries.map((entry) => ({ ...entry, recordedBy: undefined }));
    return { ...result, entries };
  }

  async uploadUrl(rtId: string, contentType: (typeof attachmentTypes)[number]) {
    const path = `${rtId}/${FOLDER}/${randomUUID()}.${extensions[contentType]}`;
    return { path, url: await this.storage.uploadUrl('attachments', path) };
  }

  async add(actor: { id: string; rtId: string }, input: EntryInput, now = new Date()) {
    const { attachmentPath, ...entry } = input;
    if (attachmentPath) await this.assertAttachment(actor.rtId, attachmentPath);
    const id = await this.repository.add({
      ...entry,
      actorId: actor.id,
      today: jakartaToday(now),
      attachmentPath: attachmentPath ?? null,
    });
    return { id };
  }

  reverse(actorId: string, entryId: string, reason: string, now = new Date()) {
    return this.repository.reverse(actorId, entryId, reason, jakartaToday(now));
  }

  async attachmentUrl(rtId: string, entryId: string) {
    const path = await this.repository.attachmentPath(rtId, entryId);
    const url = path ? await this.storage.readUrl('attachments', path, URL_SECONDS) : null;
    if (!url) throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
    return { url };
  }

  private async assertAttachment(rtId: string, path: string) {
    const folder = `${rtId}/${FOLDER}/`;
    const valid = path.startsWith(folder) && /^[0-9a-f-]{36}\.(jpg|png|pdf)$/.test(path.slice(folder.length));
    const info = valid ? await this.storage.info('attachments', path) : null;
    if (!info || info.size === 0 || info.size > MAX_ATTACHMENT_BYTES || !attachmentTypes.some((type) => type === info.contentType)) {
      throw new AppError('INVALID_ATTACHMENT', HttpStatus.BAD_REQUEST);
    }
  }
}
