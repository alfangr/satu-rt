import { z } from 'zod';

/** Where a camera's video comes from, read from what the admin typed. */
export type CameraSource = { type: 'ezviz'; serial: string } | { type: 'hls'; url: string } | { type: 'youtube'; videoId: string };

/** Only https, and only the two kinds of link the app can play. */
export function cameraSource(value: string): CameraSource | null {
  const text = value.trim();
  if (/^[A-Za-z0-9]{6,20}$/.test(text)) return { type: 'ezviz', serial: text.toUpperCase() };
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const host = url.hostname.replace(/^(www|m)\./, '');
  let id: string | null | undefined;
  if (host === 'youtu.be') id = url.pathname.slice(1);
  if (host === 'youtube.com') id = url.pathname === '/watch' ? url.searchParams.get('v') : /^\/(?:live|embed)\/([^/]+)/.exec(url.pathname)?.[1];
  if (id !== undefined) return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? { type: 'youtube', videoId: id } : null;
  return url.pathname.endsWith('.m3u8') ? { type: 'hls', url: url.href } : null;
}

export const newCameraSchema = z.object({
  name: z.string().trim().min(1, 'Isi nama lokasi.').max(50, 'Maksimal 50 huruf.'),
  /** An EZVIZ serial number, or a link to a video. */
  serial: z
    .string()
    .trim()
    .max(500, 'Link terlalu panjang.')
    .transform((value, context) => {
      const source = cameraSource(value);
      if (!source) {
        context.addIssue({ code: 'custom', message: 'Isi nomor seri Ezviz, link .m3u8, atau link YouTube (https).' });
        return z.NEVER;
      }
      return source.type === 'ezviz' ? source.serial : value;
    }),
  /** Only for an EZVIZ camera with video encryption on. */
  verifyCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{4,20}$/, 'Kode hanya huruf dan angka.')
    .or(z.literal(''))
    .default(''),
});
export type NewCameraInput = z.infer<typeof newCameraSchema>;

const key = (label: string) =>
  z.string().trim().regex(/^[A-Za-z0-9]{16,64}$/, `Salin ${label} utuh dari konsol Ezviz.`);

export const ezvizAccountSchema = z.object({
  appKey: key('AppKey'),
  appSecret: key('AppSecret'),
});
export type EzvizAccountInput = z.infer<typeof ezvizAccountSchema>;
/** What the admin page shows. The secret is never sent back. */
export type EzvizAccount = { appKey: string };

/** A camera found in the EZVIZ account of the RT, ready to be added. */
export type EzvizCamera = { serial: string; name: string; online: boolean; encrypted: boolean };

/** What residents see of a camera. */
export type Camera = { id: string; name: string };
/** The admin list. The verification code itself is never sent back. */
export type AdminCamera = Camera & { serial: string; hasCode: boolean };
/** What the browser needs to show one camera. */
export type CameraStream =
  | { type: 'ezviz'; accessToken: string; url: string; domain: string }
  | { type: 'hls'; url: string }
  | { type: 'youtube'; url: string };
