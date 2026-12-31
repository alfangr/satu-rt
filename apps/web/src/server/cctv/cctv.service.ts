import { cameraSource, type CameraStream } from '@satu-rt/shared';
import { AppError } from '../database.error';
import { HttpStatus } from '../http-status';
import type { CctvRepository } from './cctv.repository';

type TokenAnswer = {
  code: string;
  msg?: string;
  data?: { accessToken?: string; expireTime?: number; areaDomain?: string };
};
type Token = { value: string; domain: string; expiresAt: number };

const HOUR = 60 * 60 * 1000;
const unavailable = () => new AppError('CAMERA_UNAVAILABLE', HttpStatus.SERVICE_UNAVAILABLE);

/**
 * Live video comes straight from EZVIZ to the browser. The access token that allows it opens
 * every camera of the EZVIZ account, so that account must hold public area cameras only.
 */
export class CctvService {
  private token?: Token;

  constructor(
    private readonly repository: Pick<CctvRepository, 'find'>,
    private readonly env: Record<string, string | undefined> = process.env,
    private readonly request: typeof fetch = fetch,
  ) {}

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
    const token = await this.accessToken();
    const code = camera.verifyCode ? `${camera.verifyCode}@` : '';
    const url = `ezopen://${code}open.ezviz.com/${source.serial}/1.live`;
    return { type: 'ezviz', accessToken: token.value, url, domain: token.domain };
  }

  /** A token lasts for days, and EZVIZ limits how often one may be asked for. */
  private async accessToken(): Promise<Token> {
    if (this.token && this.token.expiresAt - HOUR > Date.now()) return this.token;
    const appKey = this.env.EZVIZ_APP_KEY?.trim();
    const appSecret = this.env.EZVIZ_APP_SECRET?.trim();
    if (!appKey || !appSecret) {
      console.error('CCTV: EZVIZ_APP_KEY and EZVIZ_APP_SECRET are not set.');
      throw unavailable();
    }
    // Singapore by default. A developer account only works on the host of its own region.
    const host = this.env.EZVIZ_API_DOMAIN?.trim() || 'https://isgpopen.ezvizlife.com';
    let answer: TokenAnswer;
    try {
      const response = await this.request(`${host}/api/lapp/token/get`, {
        method: 'POST',
        body: new URLSearchParams({ appKey, appSecret }),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      });
      answer = (await response.json()) as TokenAnswer;
    } catch (error) {
      console.error('CCTV: EZVIZ could not be reached.', error);
      throw unavailable();
    }
    if (answer.code !== '200' || !answer.data?.accessToken) {
      console.error(`CCTV: EZVIZ refused a token. Code ${answer.code}: ${answer.msg ?? ''}`);
      throw unavailable();
    }
    this.token = {
      value: answer.data.accessToken,
      domain: answer.data.areaDomain || host,
      expiresAt: answer.data.expireTime ?? 0,
    };
    return this.token;
  }
}
