import { cameraSource, type CameraStream, type EzvizAccount, type EzvizAccountInput, type EzvizCamera } from '@satu-rt/shared';
import { AppError } from '../database.error';
import { HttpStatus } from '../http-status';
import type { CctvRepository } from './cctv.repository';
import { open, seal } from './secret-box';

type TokenAnswer = {
  code: string;
  msg?: string;
  data?: { accessToken?: string; expireTime?: number; areaDomain?: string };
};
type Token = { value: string; domain: string; expiresAt: number; account: string };

type CameraListAnswer = {
  code: string;
  msg?: string;
  data?: { deviceSerial: string; channelName?: string; deviceName?: string; status?: number; isEncrypt?: number }[];
};

/** The service is for Indonesia, whose EZVIZ accounts are on the Singapore platform. */
const EZVIZ_HOST = 'https://isgpopen.ezvizlife.com';
const HOUR = 60 * 60 * 1000;
const unavailable = () => new AppError('CAMERA_UNAVAILABLE', HttpStatus.SERVICE_UNAVAILABLE);

/**
 * Live video comes straight from EZVIZ to the browser. Each RT brings its own EZVIZ account.
 * The access token that allows the video opens every camera of that account, so it should hold
 * public area cameras only.
 */
export class CctvService {
  private tokens = new Map<string, Token>();

  constructor(
    private readonly repository: Pick<CctvRepository, 'find' | 'account' | 'saveAccount' | 'removeAccount'>,
    private readonly env: Record<string, string | undefined> = process.env,
    private readonly request: typeof fetch = fetch,
  ) {}

  async account(rtId: string): Promise<EzvizAccount | null> {
    const stored = await this.repository.account(rtId);
    return stored && { appKey: stored.appKey };
  }

  /** Keys are only kept when EZVIZ accepts them, so a typing mistake shows at once. */
  async connect(actorId: string, input: EzvizAccountInput): Promise<void> {
    const answer = await this.askToken(input.appKey, input.appSecret, EZVIZ_HOST);
    if (answer.code !== '200') throw new AppError('EZVIZ_REJECTED', HttpStatus.BAD_REQUEST);
    await this.repository.saveAccount(actorId, {
      appKey: input.appKey,
      sealedSecret: seal(input.appSecret, this.env.SESSION_SECRET),
      apiDomain: EZVIZ_HOST,
    });
  }

  async disconnect(actorId: string): Promise<void> {
    await this.repository.removeAccount(actorId);
  }

  /** The cameras of the RT's account, so the admin can pick one instead of typing its serial number. */
  async cameras(rtId: string): Promise<EzvizCamera[]> {
    const token = await this.accessToken(rtId);
    const answer = await this.post<CameraListAnswer>(token.domain, '/api/lapp/camera/list', {
      accessToken: token.value,
      pageStart: '0',
      pageSize: '50',
    });
    if (answer.code !== '200') {
      console.error(`CCTV: EZVIZ gave no camera list. Code ${answer.code}: ${answer.msg ?? ''}`);
      throw unavailable();
    }
    // A recorder has many channels under one serial number; the app plays the first.
    const found = new Map<string, EzvizCamera>();
    for (const item of answer.data ?? []) {
      if (found.has(item.deviceSerial)) continue;
      found.set(item.deviceSerial, {
        serial: item.deviceSerial,
        name: item.channelName || item.deviceName || item.deviceSerial,
        online: item.status === 1,
        encrypted: item.isEncrypt === 1,
      });
    }
    return [...found.values()];
  }

  async stream(rtId: string, cameraId: string): Promise<CameraStream> {
    const camera = await this.repository.find(rtId, cameraId);
    if (!camera) throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
    // The column holds an EZVIZ serial number or a link. A link is played as it is, never fetched here.
    const source = cameraSource(camera.serial);
    if (!source) throw unavailable();
    if (source.type === 'hls') return { type: 'hls', url: source.url };
    if (source.type === 'youtube') {
      return { type: 'youtube', url: `https://www.youtube-nocookie.com/embed/${source.videoId}?autoplay=1&mute=1&playsinline=1` };
    }
    const token = await this.accessToken(rtId);
    const code = camera.verifyCode ? `${camera.verifyCode}@` : '';
    const url = `ezopen://${code}open.ezviz.com/${source.serial}/1.live`;
    return { type: 'ezviz', accessToken: token.value, url, domain: token.domain };
  }

  /** A token lasts for days, and EZVIZ limits how often one may be asked for. */
  private async accessToken(rtId: string): Promise<Token> {
    const stored = await this.repository.account(rtId);
    if (!stored) throw unavailable();
    // A token belongs to the keys it was made with, so new keys mean a new token.
    const account = `${stored.appKey} ${stored.sealedSecret}`;
    const cached = this.tokens.get(rtId);
    if (cached && cached.account === account && cached.expiresAt - HOUR > Date.now()) return cached;

    const appSecret = open(stored.sealedSecret, this.env.SESSION_SECRET);
    if (!appSecret) {
      console.error(`CCTV: the EZVIZ secret of RT ${rtId} cannot be opened. It has to be entered again.`);
      throw unavailable();
    }
    const answer = await this.askToken(stored.appKey, appSecret, stored.apiDomain);
    if (answer.code !== '200' || !answer.data?.accessToken) {
      console.error(`CCTV: EZVIZ refused a token. Code ${answer.code}: ${answer.msg ?? ''}`);
      throw unavailable();
    }
    const token = {
      value: answer.data.accessToken,
      domain: answer.data.areaDomain || stored.apiDomain,
      expiresAt: answer.data.expireTime ?? 0,
      account,
    };
    this.tokens.set(rtId, token);
    return token;
  }

  private askToken(appKey: string, appSecret: string, apiDomain: string): Promise<TokenAnswer> {
    return this.post<TokenAnswer>(apiDomain, '/api/lapp/token/get', { appKey, appSecret });
  }

  private async post<T>(domain: string, path: string, form: Record<string, string>): Promise<T> {
    // EZVIZ_API_OVERRIDE is for the tests, which must not reach EZVIZ.
    const host = this.env.EZVIZ_API_OVERRIDE || domain;
    try {
      const response = await this.request(`${host}${path}`, {
        method: 'POST',
        body: new URLSearchParams(form),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      });
      return (await response.json()) as T;
    } catch (error) {
      console.error('CCTV: EZVIZ could not be reached.', error);
      throw unavailable();
    }
  }
}
