import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@satu-rt/shared';
import { ALLOW_PIN_CHANGE, IS_PUBLIC, ROLES } from './access.js';
import { AuthRepository, type UserRecord } from './auth.repository.js';
import { AuthError } from './errors.js';
import { readCookie, SESSION_COOKIE, SessionService } from './session.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    private readonly users: AuthRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest<{ headers: { cookie?: string }; user?: UserRecord }>();
    const token = readCookie(request.headers.cookie, SESSION_COOKIE);
    const claims = token ? await this.sessions.verify(token) : null;
    // The user is reloaded on every request so deactivation and PIN changes apply at once.
    const user = claims ? await this.users.findById(claims.userId) : null;
    if (!claims || !user || !user.isActive || user.sessionVersion !== claims.version) {
      throw new AuthError('UNAUTHENTICATED');
    }
    if (user.mustChangePin && !this.reflector.getAllAndOverride<boolean>(ALLOW_PIN_CHANGE, targets)) {
      throw new AuthError('PIN_CHANGE_REQUIRED');
    }
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, targets);
    if (roles && !roles.includes(user.role)) throw new AuthError('FORBIDDEN');

    request.user = user;
    return true;
  }
}
