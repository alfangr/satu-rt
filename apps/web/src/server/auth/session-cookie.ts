import type { UserRecord } from './auth.repository';
import { SESSION_COOKIE, SESSION_SECONDS, type SessionService } from './session';

const cookie = (value: string, maxAge: number) =>
  `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}` +
  (process.env.NODE_ENV === 'production' ? '; Secure' : '');

export async function sessionCookie(sessions: SessionService, user: UserRecord) {
  return cookie(await sessions.sign({ userId: user.id, version: user.sessionVersion }), SESSION_SECONDS);
}

export const expiredCookie = () => cookie('', 0);
