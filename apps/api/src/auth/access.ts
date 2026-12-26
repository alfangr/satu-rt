import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Role } from '@satu-rt/shared';
import type { UserRecord } from './auth.repository.js';
import { AuthError } from './errors.js';

export const IS_PUBLIC = 'auth:public';
export const ALLOW_PIN_CHANGE = 'auth:allow-pin-change';
export const ROLES = 'auth:roles';

/** Every route requires a session unless marked public. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Reachable while the initial PIN has not been changed. */
export const AllowPinChange = () => SetMetadata(ALLOW_PIN_CHANGE, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<{ user: UserRecord }>().user,
);

/** Admins can access every house; residents only their own. */
export function assertHouseAccess(user: Pick<UserRecord, 'role' | 'houseId'>, houseId: string): void {
  if (user.role !== 'ADMIN' && user.houseId !== houseId) throw new AuthError('FORBIDDEN');
}
