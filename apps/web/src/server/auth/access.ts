import type { Role } from '@satu-rt/shared';
import type { AuthRepository, UserRecord } from './auth.repository';
import { AuthError } from './errors';
import { readCookie, SESSION_COOKIE, type SessionService } from './session';

/** `allowNoRt` lets the superadmin through. Only for routes that touch no RT data. */
export type Access = { allowPinChange?: boolean; allowNoRt?: boolean; roles?: Role[] };

/** Returns the signed-in user, or throws. Every non-public API route goes through here. */
export async function authorize(
  access: Access,
  cookie: string | null | undefined,
  sessions: Pick<SessionService, 'verify'>,
  users: Pick<AuthRepository, 'findById'>,
): Promise<UserRecord> {
  const token = readCookie(cookie ?? undefined, SESSION_COOKIE);
  const claims = token ? await sessions.verify(token) : null;
  // The user is reloaded on every request so deactivation and PIN changes apply at once.
  const user = claims ? await users.findById(claims.userId) : null;
  if (!claims || !user || !user.isActive || user.sessionVersion !== claims.version) {
    throw new AuthError('UNAUTHENTICATED');
  }
  if (user.mustChangePin && !access.allowPinChange) throw new AuthError('PIN_CHANGE_REQUIRED');
  if (access.roles && !access.roles.includes(user.role)) throw new AuthError('FORBIDDEN');
  if (!user.rtId && !access.allowNoRt) throw new AuthError('FORBIDDEN');
  return user;
}

/** Admins can access every house; residents only their own. */
export function assertHouseAccess(user: Pick<UserRecord, 'role' | 'houseId'>, houseId: string): void {
  if (user.role !== 'ADMIN' && user.houseId !== houseId) throw new AuthError('FORBIDDEN');
}
