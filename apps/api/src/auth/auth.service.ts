import { Injectable } from '@nestjs/common';
import type { SessionUser } from '@satu-rt/shared';
import argon2 from 'argon2';
import { AuthRepository, type UserRecord } from './auth.repository.js';
import { AuthError } from './errors.js';

const WINDOW_SECONDS = 15 * 60;
const MAX_PER_PHONE = 10;
const MAX_PER_IP = 100;
const MAX_ATTEMPTS = 5;

/** Verified when the phone number is unknown, so both cases take similar time. */
const dummyHash = argon2.hash('unused-dummy-pin');

export function toSessionUser(user: UserRecord): SessionUser {
  const { id, name, role, houseId, house, mustChangePin } = user;
  return { id, name, role, houseId, house, mustChangePin };
}

@Injectable()
export class AuthService {
  constructor(private readonly users: AuthRepository) {}

  async login(phone: string, pin: string, ip: string): Promise<UserRecord> {
    const allowed =
      (await this.users.hitRateLimit(`login:ip:${ip}`, WINDOW_SECONDS, MAX_PER_IP)) &&
      (await this.users.hitRateLimit(`login:phone:${phone}`, WINDOW_SECONDS, MAX_PER_PHONE));
    if (!allowed) throw new AuthError('LOCKED');

    const user = await this.users.findByPhone(phone);
    if (!user || !user.isActive) {
      await argon2.verify(await dummyHash, pin);
      throw new AuthError('INVALID_CREDENTIALS');
    }
    await this.checkPin(user, pin);
    if (user.role === 'ADMIN') await this.users.audit(user.id, 'LOGIN');
    return user;
  }

  async changePin(user: UserRecord, currentPin: string, newPin: string): Promise<UserRecord> {
    await this.checkPin(user, currentPin);
    const updated = await this.users.updatePin(user.id, await argon2.hash(newPin), user.sessionVersion);
    if (!updated) throw new AuthError('UNAUTHENTICATED');
    if (user.role === 'ADMIN') await this.users.audit(user.id, 'CHANGE_PIN');
    return { ...user, mustChangePin: false, sessionVersion: user.sessionVersion + 1 };
  }

  private async checkPin(user: UserRecord, pin: string): Promise<void> {
    const attempt = await this.users.claimLoginAttempt(user.id);
    if (attempt === 0) throw new AuthError('LOCKED');
    if (!(await argon2.verify(user.pinHash, pin))) {
      throw new AuthError(attempt >= MAX_ATTEMPTS ? 'LOCKED' : 'INVALID_CREDENTIALS');
    }
    await this.users.clearLoginAttempts(user.id);
  }
}
