import { describe, expect, it, vi } from 'vitest';
import type { StoredAccount } from './cctv.repository';
import { CctvService } from './cctv.service';
import { open, seal } from './secret-box';

const env = { SESSION_SECRET: 'test-only-secret-with-at-least-32-chars' };
const host = 'https://isgpopen.ezvizlife.com';
const input = { appKey: 'k'.repeat(32), appSecret: 's'.repeat(32) };
const camera = { serial: 'ABC123456', verifyCode: null as string | null };
const stored = (): StoredAccount => ({ appKey: input.appKey, sealedSecret: seal(input.appSecret, env.SESSION_SECRET), apiDomain: host });
const repository = (found: typeof camera | null = camera, account: StoredAccount | null = stored()) => ({
  find: vi.fn(async () => found),
  account: vi.fn(async () => account),
  saveAccount: vi.fn<(actorId: string, account: StoredAccount) => Promise<void>>(async () => {}),
  removeAccount: vi.fn(async () => {}),
});
const ezviz = (body: unknown) => vi.fn<typeof fetch>(async () => Response.json(body));
const issued = { code: '200', data: { accessToken: 'at.1', expireTime: Date.now() + 7 * 24 * 60 * 60 * 1000 } };

describe('secret box', () => {
  it('opens only with the key that sealed it', () => {
    const sealed = seal('secret', env.SESSION_SECRET);
    expect(sealed).not.toContain('secret');
    expect(open(sealed, env.SESSION_SECRET)).toBe('secret');
    expect(open(sealed, 'another-secret')).toBeNull();
    expect(open('broken', env.SESSION_SECRET)).toBeNull();
  });
});

describe('CctvService', () => {
  it('uses the account of the RT and asks EZVIZ for a token only once', async () => {
    const request = ezviz(issued);
    const service = new CctvService(repository(), env, request);
    await service.stream('rt', 'camera');
    await expect(service.stream('rt', 'camera')).resolves.toEqual({
      type: 'ezviz',
      accessToken: 'at.1',
      url: 'ezopen://open.ezviz.com/ABC123456/1.live',
      domain: host,
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(String(request.mock.calls[0]![1]!.body)).toContain(input.appSecret);
    // Another RT never gets the token of this one.
    await service.stream('rt-2', 'camera');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('puts the verification code of an encrypted camera in the address', async () => {
    const service = new CctvService(repository({ ...camera, verifyCode: 'ABCDEF' }), env, ezviz(issued));
    expect(await service.stream('rt', 'camera')).toMatchObject({ url: 'ezopen://ABCDEF@open.ezviz.com/ABC123456/1.live' });
  });

  it('plays a link without an EZVIZ account', async () => {
    const request = ezviz(issued);
    const service = new CctvService(repository({ ...camera, serial: 'https://youtu.be/dQw4w9WgXcQ' }, null), env, request);
    await expect(service.stream('rt', 'camera')).resolves.toMatchObject({ type: 'youtube' });
    expect(request).not.toHaveBeenCalled();
  });

  it('asks nothing of EZVIZ for a camera of another RT', async () => {
    const request = ezviz(issued);
    const service = new CctvService(repository(null), env, request);
    await expect(service.stream('rt', 'camera')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(request).not.toHaveBeenCalled();
  });

  it('keeps accepted keys with the secret sealed, and refuses wrong ones', async () => {
    const saved = repository();
    await new CctvService(saved, env, ezviz(issued)).connect('actor', input);
    const kept = saved.saveAccount.mock.calls[0]![1];
    expect(kept.sealedSecret).not.toContain(input.appSecret);
    expect(open(kept.sealedSecret, env.SESSION_SECRET)).toBe(input.appSecret);

    const refused = repository();
    const service = new CctvService(refused, env, ezviz({ code: '10017', msg: 'appKey does not exist' }));
    await expect(service.connect('actor', input)).rejects.toMatchObject({ code: 'EZVIZ_REJECTED' });
    expect(refused.saveAccount).not.toHaveBeenCalled();
  });

  it('never returns the secret', async () => {
    await expect(new CctvService(repository(), env).account('rt')).resolves.toEqual({ appKey: input.appKey });
  });

  it('lists the cameras of the account, one per serial number', async () => {
    const request = vi.fn<typeof fetch>(async (url) =>
      Response.json(
        String(url).endsWith('/token/get')
          ? issued
          : { code: '200', data: [
              { deviceSerial: 'ABC123456', channelName: 'Gerbang', status: 1, isEncrypt: 0 },
              { deviceSerial: 'ABC123456', channelName: 'Channel 2', status: 1 },
              { deviceSerial: 'XYZ987654', status: 0, isEncrypt: 1 },
            ] },
      ),
    );
    await expect(new CctvService(repository(), env, request).cameras('rt')).resolves.toEqual([
      { serial: 'ABC123456', name: 'Gerbang', online: true, encrypted: false },
      { serial: 'XYZ987654', name: 'XYZ987654', online: false, encrypted: true },
    ]);
  });

  it('has no video without an account', async () => {
    const service = new CctvService(repository(camera, null), env, ezviz(issued));
    await expect(service.stream('rt', 'camera')).rejects.toMatchObject({ code: 'CAMERA_UNAVAILABLE' });
  });
});
