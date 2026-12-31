import { describe, expect, it, vi } from 'vitest';
import { CctvService } from './cctv.service';

const env = { EZVIZ_APP_KEY: 'key', EZVIZ_APP_SECRET: 'secret' };
const camera = { serial: 'ABC123456', verifyCode: null as string | null };
const repository = (found: typeof camera | null = camera) => ({ find: vi.fn(async () => found) });
const ezviz = (body: unknown) => vi.fn<typeof fetch>(async () => Response.json(body));
const issued = { code: '200', data: { accessToken: 'at.1', expireTime: Date.now() + 7 * 24 * 60 * 60 * 1000 } };

describe('CctvService', () => {
  it('builds the live address and asks EZVIZ for a token only once', async () => {
    const request = ezviz(issued);
    const service = new CctvService(repository(), env, request);
    await service.stream('rt', 'camera');
    await expect(service.stream('rt', 'camera')).resolves.toEqual({
      type: 'ezviz',
      accessToken: 'at.1',
      url: 'ezopen://open.ezviz.com/ABC123456/1.live',
      domain: 'https://isgpopen.ezvizlife.com',
    });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('puts the verification code of an encrypted camera in the address', async () => {
    const service = new CctvService(repository({ ...camera, verifyCode: 'ABCDEF' }), env, ezviz(issued));
    expect((await service.stream('rt', 'camera')).url).toBe('ezopen://ABCDEF@open.ezviz.com/ABC123456/1.live');
  });

  it('plays a link without EZVIZ or its keys', async () => {
    const request = ezviz(issued);
    const service = new CctvService(repository({ ...camera, serial: 'https://youtu.be/dQw4w9WgXcQ' }), {}, request);
    await expect(service.stream('rt', 'camera')).resolves.toMatchObject({ type: 'youtube' });
    expect(request).not.toHaveBeenCalled();
  });

  it('asks nothing of EZVIZ for a camera of another RT', async () => {
    const request = ezviz(issued);
    const service = new CctvService(repository(null), env, request);
    await expect(service.stream('rt', 'camera')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(request).not.toHaveBeenCalled();
  });

  it('hides why the video is unavailable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const [settings, body] of [[{}, issued], [env, { code: '10017', msg: 'appKey does not exist' }]] as const) {
      const service = new CctvService(repository(), settings, ezviz(body));
      await expect(service.stream('rt', 'camera')).rejects.toMatchObject({ code: 'CAMERA_UNAVAILABLE' });
    }
    vi.restoreAllMocks();
  });
});
