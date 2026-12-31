import { describe, expect, it } from 'vitest';
import { newCameraSchema } from './camera.js';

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
