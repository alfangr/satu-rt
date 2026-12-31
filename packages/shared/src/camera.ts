import { z } from 'zod';

export const newCameraSchema = z.object({
  name: z.string().trim().min(1, 'Isi nama lokasi.').max(50, 'Maksimal 50 huruf.'),
  serial: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6,20}$/, 'Isi nomor seri, hanya huruf dan angka.'),
  /** Only for a camera with video encryption on. */
  verifyCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{4,20}$/, 'Kode hanya huruf dan angka.')
    .or(z.literal(''))
    .default(''),
});
export type NewCameraInput = z.infer<typeof newCameraSchema>;

/** What residents see of a camera. */
export type Camera = { id: string; name: string };
/** The admin list. The verification code itself is never sent back. */
export type AdminCamera = Camera & { serial: string; hasCode: boolean };
/** What the browser player needs to show one camera. */
export type CameraStream = { accessToken: string; url: string; domain: string };
