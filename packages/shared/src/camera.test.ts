import { describe, expect, it } from 'vitest';
import { cameraSource, ezvizAccountSchema, newCameraSchema } from './camera.js';

describe('newCameraSchema', () => {
  it('cleans the serial number and allows an empty code', () => {
    expect(newCameraSchema.parse({ name: ' Masjid ', serial: ' abc123456 ' })).toEqual({
      name: 'Masjid',
      serial: 'ABC123456',
      verifyCode: '',
    });
  });

  it('refuses text that would change the video address', () => {
    for (const bad of [{ serial: 'ABC123/1.live' }, { verifyCode: 'a@b.com' }]) {
      expect(newCameraSchema.safeParse({ name: 'Pos', serial: 'ABC123456', ...bad }).success).toBe(false);
    }
  });
});

describe('ezvizAccountSchema', () => {
  it('needs both keys copied in full', () => {
    const keys = { appKey: 'a'.repeat(32), appSecret: 'b'.repeat(32) };
    expect(ezvizAccountSchema.safeParse(keys).success).toBe(true);
    expect(ezvizAccountSchema.safeParse({ ...keys, appSecret: 'b b' }).success).toBe(false);
  });
});

describe('cameraSource', () => {
  it('reads serial numbers, HLS links and YouTube links', () => {
    expect(cameraSource('abc123456')).toEqual({ type: 'ezviz', serial: 'ABC123456' });
    expect(cameraSource('https://cctv.example.com/Pos/index.m3u8?k=Ab')).toEqual({
      type: 'hls',
      url: 'https://cctv.example.com/Pos/index.m3u8?k=Ab',
    });
    for (const link of ['https://youtu.be/dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/live/dQw4w9WgXcQ?si=x']) {
      expect(cameraSource(link)).toEqual({ type: 'youtube', videoId: 'dQw4w9WgXcQ' });
    }
  });

  it('refuses other links', () => {
    for (const bad of ['http://cctv.example.com/a.m3u8', 'rtsp://192.168.1.2/a', 'https://example.com/page', 'javascript:alert(1)', 'https://youtube.com/@channel']) {
      expect(cameraSource(bad), bad).toBeNull();
    }
  });
});
