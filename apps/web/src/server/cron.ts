import { createHash, timingSafeEqual } from 'node:crypto';
import { AuthError } from './auth/errors';

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Vercel Cron sends "Authorization: Bearer <CRON_SECRET>". Closed when the secret is unset. */
export function assertCronSecret(header: string | null): void {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16 || !header || !timingSafeEqual(digest(header), digest(`Bearer ${secret}`))) {
    throw new AuthError('UNAUTHENTICATED');
  }
}
