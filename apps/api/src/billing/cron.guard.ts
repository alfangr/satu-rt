import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { AuthError } from '../auth/errors.js';

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Vercel Cron sends "Authorization: Bearer <CRON_SECRET>". Closed when the secret is unset. */
@Injectable()
export class CronGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const secret = process.env.CRON_SECRET;
    const header = context.switchToHttp().getRequest<{ headers: { authorization?: string } }>().headers.authorization;
    if (!secret || secret.length < 16 || !header || !timingSafeEqual(digest(header), digest(`Bearer ${secret}`))) {
      throw new AuthError('UNAUTHENTICATED');
    }
    return true;
  }
}
