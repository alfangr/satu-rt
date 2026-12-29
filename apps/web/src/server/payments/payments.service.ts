import { HttpStatus } from '../http-status';
import {
  currentPeriod, imageTypes, jakartaToday, MAX_PROOF_BYTES, type PaymentOptions,
} from '@satu-rt/shared';
import { randomUUID } from 'node:crypto';
import { AppError } from '../database.error';
import { StorageService, type Bucket } from '../storage.service';
import { PaymentsRepository } from './payments.repository';

type Payer = { id: string; rtId: string; houseId: string | null };
type Selection = { count: number; expectedTotal: number; idempotencyKey: string };

const QRIS_URL_SECONDS = 60 * 60;
const PROOF_URL_SECONDS = 5 * 60;

export class PaymentsService {
  constructor(
    private readonly repository: PaymentsRepository,
    private readonly storage: StorageService,
  ) {}

  async options(user: Payer, now = new Date()): Promise<PaymentOptions> {
    const houseId = this.houseOf(user);
    const [months, settings] = await Promise.all([
      this.repository.payableMonths(user.rtId, houseId, currentPeriod(now)),
      this.repository.bankAndQris(user.rtId),
    ]);
    return {
      months,
      bank:
        settings?.bank_name && settings.bank_account
          ? { name: settings.bank_name, account: settings.bank_account, holder: settings.bank_holder }
          : null,
      qrisUrl: settings?.qris_path ? await this.storage.readUrl('assets', settings.qris_path, QRIS_URL_SECONDS) : null,
    };
  }

  async history(user: Payer) {
    return user.houseId ? this.repository.listByHouse(user.rtId, user.houseId) : [];
  }

  /** The browser uploads straight to Storage, into a folder named after its own RT and house. */
  async proofUploadUrl(user: Payer, contentType: (typeof imageTypes)[number]) {
    return this.newUpload('proofs', `${user.rtId}/${this.houseOf(user)}`, contentType);
  }

  qrisUploadUrl(rtId: string, contentType: (typeof imageTypes)[number]) {
    return this.newUpload('assets', `${rtId}/qris`, contentType);
  }

  async submit(
    user: Payer,
    input: Selection & { method: 'QRIS' | 'TRANSFER'; proofPath: string },
    now = new Date(),
  ) {
    const houseId = this.houseOf(user);
    await this.assertImage('proofs', `${user.rtId}/${houseId}`, input.proofPath);
    const id = await this.repository.create({ ...input, houseId, userId: user.id, currentPeriod: currentPeriod(now) });
    return { id };
  }

  async detail(rtId: string, id: string) {
    const found = await this.repository.find(rtId, id);
    if (!found) throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
    const proofUrl = found.proofPath
      ? await this.storage.readUrl('proofs', found.proofPath, PROOF_URL_SECONDS)
      : null;
    return { ...found.payment, proofUrl };
  }

  approve(actorId: string, id: string, now = new Date()) {
    return this.repository.approve(actorId, id, jakartaToday(now));
  }

  reject(actorId: string, id: string, reason: string, now = new Date()) {
    return this.repository.reject(actorId, id, reason, currentPeriod(now));
  }

  payableFor(rtId: string, houseId: string, now = new Date()) {
    return this.repository.payableMonths(rtId, houseId, currentPeriod(now));
  }

  async recordCash(actorId: string, input: Selection & { houseId: string }, now = new Date()) {
    const id = await this.repository.recordCash({
      ...input,
      actorId,
      currentPeriod: currentPeriod(now),
      today: jakartaToday(now),
    });
    return { id };
  }

  async qrisUrl(rtId: string) {
    const path = (await this.repository.bankAndQris(rtId))?.qris_path;
    return path ? this.storage.readUrl('assets', path, QRIS_URL_SECONDS) : null;
  }

  async saveQris(actor: { id: string; rtId: string }, path: string) {
    await this.assertImage('assets', `${actor.rtId}/qris`, path);
    await this.repository.saveQris(actor.id, path);
  }

  private houseOf(user: Payer): string {
    if (!user.houseId) throw new AppError('NO_HOUSE', HttpStatus.CONFLICT);
    return user.houseId;
  }

  private async newUpload(bucket: Bucket, folder: string, contentType: (typeof imageTypes)[number]) {
    const path = `${folder}/${randomUUID()}.${contentType === 'image/png' ? 'png' : 'jpg'}`;
    return { path, url: await this.storage.uploadUrl(bucket, path) };
  }

  /** The client chooses the path, so check ownership and what was actually uploaded. */
  private async assertImage(bucket: Bucket, folder: string, path: string) {
    const valid = path.startsWith(`${folder}/`) && /^[0-9a-f-]{36}\.(jpg|png)$/.test(path.slice(folder.length + 1));
    const info = valid ? await this.storage.info(bucket, path) : null;
    if (!info || info.size === 0 || info.size > MAX_PROOF_BYTES || !imageTypes.some((type) => type === info.contentType)) {
      throw new AppError('INVALID_PROOF', HttpStatus.BAD_REQUEST);
    }
  }
}
