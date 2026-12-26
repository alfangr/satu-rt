import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import argon2 from 'argon2';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ALLOW_PIN_CHANGE, assertHouseAccess, ROLES } from './access.js';
import { AuthGuard } from './auth.guard.js';
import type { AuthRepository, UserRecord } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { readCookie, SESSION_COOKIE, SessionService } from './session.js';

let pinHash: string;
let user: UserRecord;
let attempts: number;

/** In-memory stand-in. The SQL functions are checked separately against PostgreSQL. */
const repository = {
  findByPhone: async (phone: string) => (phone === '6281200000002' ? user : null),
  findById: async (id: string) => (id === user.id ? user : null),
  claimLoginAttempt: async () => (attempts >= 5 ? 0 : ++attempts),
  clearLoginAttempts: async () => void (attempts = 0),
  hitRateLimit: async () => true,
  updatePin: async (_id: string, hash: string, version: number) => {
    if (version !== user.sessionVersion) return false;
    user = { ...user, pinHash: hash, mustChangePin: false, sessionVersion: version + 1 };
    return true;
  },
  audit: async () => {},
} as unknown as AuthRepository;

beforeAll(async () => {
  process.env.SESSION_SECRET = 'test-only-secret-with-at-least-32-chars';
  pinHash = await argon2.hash('111111');
});

beforeEach(() => {
  attempts = 0;
  user = {
    id: 'user-1', name: 'Sample', role: 'RESIDENT', houseId: 'house-1', house: null,
    pinHash, isActive: true, mustChangePin: false, sessionVersion: 0,
  };
});

const login = (pin: string, phone = '6281200000002') => new AuthService(repository).login(phone, pin, '1.1.1.1');

describe('login', () => {
  it('accepts the right PIN and resets the attempt counter', async () => {
    await expect(login('000000')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await expect(login('111111')).resolves.toMatchObject({ id: 'user-1' });
    expect(attempts).toBe(0);
  });

  it('gives the same error for an unknown phone and an inactive user', async () => {
    await expect(login('111111', '6281299999999')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    user.isActive = false;
    await expect(login('111111')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });

  it('locks on the fifth wrong PIN, even for a later correct PIN', async () => {
    for (let i = 0; i < 4; i++) await expect(login('000000')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await expect(login('000000')).rejects.toMatchObject({ code: 'LOCKED' });
    await expect(login('111111')).rejects.toMatchObject({ code: 'LOCKED' });
  });
});

describe('change PIN', () => {
  it('requires the current PIN and invalidates older sessions', async () => {
    const service = new AuthService(repository);
    await expect(service.changePin(user, '000000', '222222')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await expect(service.changePin(user, '111111', '222222')).resolves.toMatchObject({
      sessionVersion: 1,
      mustChangePin: false,
    });
  });
});

describe('access control', () => {
  async function run(metadata: Record<string, unknown>, cookie?: string) {
    const reflector = { getAllAndOverride: (key: string) => metadata[key] } as unknown as Reflector;
    const request = { headers: { cookie } };
    const context = {
      getHandler: () => null,
      getClass: () => null,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return new AuthGuard(reflector, new SessionService(), repository).canActivate(context);
  }
  const cookie = async (version = 0) =>
    `${SESSION_COOKIE}=${await new SessionService().sign({ userId: 'user-1', version })}`;

  it('rejects a missing, tampered or outdated session', async () => {
    await expect(run({})).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    await expect(run({}, `${await cookie()}x`)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    await expect(run({}, await cookie(9))).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    await expect(run({}, await cookie())).resolves.toBe(true);
  });

  it('rejects a deactivated user with a valid session', async () => {
    user.isActive = false;
    await expect(run({}, await cookie())).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('blocks everything else until the initial PIN is changed', async () => {
    user.mustChangePin = true;
    await expect(run({}, await cookie())).rejects.toMatchObject({ code: 'PIN_CHANGE_REQUIRED' });
    await expect(run({ [ALLOW_PIN_CHANGE]: true }, await cookie())).resolves.toBe(true);
  });

  it('keeps residents out of admin routes', async () => {
    await expect(run({ [ROLES]: ['ADMIN'] }, await cookie())).rejects.toMatchObject({ code: 'FORBIDDEN' });
    user.role = 'ADMIN';
    await expect(run({ [ROLES]: ['ADMIN'] }, await cookie())).resolves.toBe(true);
  });

  it('limits residents to their own house', () => {
    expect(() => assertHouseAccess(user, 'house-1')).not.toThrow();
    expect(() => assertHouseAccess(user, 'house-2')).toThrow();
    expect(() => assertHouseAccess({ role: 'ADMIN', houseId: null }, 'house-2')).not.toThrow();
  });

  it('reads the named cookie only', () => {
    expect(readCookie('a=1; saturt_session=abc', SESSION_COOKIE)).toBe('abc');
    expect(readCookie('a=1', SESSION_COOKIE)).toBeUndefined();
  });
});
