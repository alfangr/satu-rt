import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserRecord } from './auth/auth.repository';
import { SESSION_COOKIE, SessionService } from './auth/session';

/** Calls every real API route, so a new route cannot be left open by accident. */
const mocks = vi.hoisted(() => ({ user: undefined as UserRecord | undefined }));
vi.mock('./services', async () => {
  const { SessionService } = await import('./auth/session');
  return { services: () => ({ sessions: new SessionService(), users: { findById: async () => mocks.user ?? null } }) };
});

process.env.SESSION_SECRET = 'test-only-secret-with-at-least-32-chars';

type Handler = (request: Request, segment: { params: Promise<Record<string, string>> }) => Promise<Response>;
const modules = import.meta.glob<Record<string, Handler>>('../app/api/**/route.ts', { eager: true });
const routes = Object.entries(modules).flatMap(([file, module]) =>
  Object.entries(module).map(([method, handler]) => ({
    method,
    path: file.replace('../app', '').replace('/route.ts', ''),
    handler,
  })),
);

/** Routes reachable without a session. Anything else must refuse. */
const open = ['GET /api/health', 'POST /api/auth/login', 'POST /api/auth/logout'];
const name = (route: { method: string; path: string }) => `${route.method} ${route.path}`;

const call = async (route: (typeof routes)[number], cookie = '') =>
  route.handler(new Request(`http://localhost${route.path}`, { method: route.method, headers: { cookie } }), {
    params: Promise.resolve({}),
  });

const session = async () => `${SESSION_COOKIE}=${await new SessionService().sign({ userId: 'user-1', version: 0 })}`;

beforeEach(() => {
  mocks.user = {
    id: 'user-1', name: 'Sample', role: 'RESIDENT', rtId: 'rt-1', position: null, houseId: 'house-1', house: null,
    pinHash: '', isActive: true, mustChangePin: false, sessionVersion: 0,
  };
});

describe('API access', () => {
  it('finds the routes', () => {
    expect(routes.length).toBeGreaterThan(30);
  });

  it('refuses every private route without a session', async () => {
    for (const route of routes.filter((item) => !open.includes(name(item)))) {
      expect((await call(route)).status, name(route)).toBe(401);
    }
  });

  it('refuses every admin route to a resident', async () => {
    const admin = routes.filter((route) => route.path.startsWith('/api/admin/'));
    expect(admin.length).toBeGreaterThan(20);
    for (const route of admin) expect((await call(route, await session())).status, name(route)).toBe(403);
  });

  it('keeps superadmin routes to the superadmin', async () => {
    const owner = routes.filter((route) => route.path.startsWith('/api/superadmin/'));
    expect(owner).toHaveLength(6);
    for (const role of ['RESIDENT', 'ADMIN'] as const) {
      mocks.user!.role = role;
      for (const route of owner) expect((await call(route, await session())).status, `${role} ${name(route)}`).toBe(403);
    }
  });

  it('lets only the own profile and PIN change through before the first PIN change', async () => {
    mocks.user!.mustChangePin = true;
    const passed = [];
    for (const route of routes.filter((item) => !open.includes(name(item)) && item.path !== '/api/cron/bills')) {
      const response = await call(route, await session());
      if (response.status !== 403) passed.push(name(route));
    }
    expect(passed.sort()).toEqual(['GET /api/auth/me', 'POST /api/auth/change-pin']);
  });

  it('keeps the superadmin away from RT data', async () => {
    Object.assign(mocks.user!, { role: 'SUPERADMIN', rtId: null, houseId: null });
    const passed = [];
    for (const route of routes.filter((item) => !open.includes(name(item)) && item.path !== '/api/cron/bills'
      && !item.path.startsWith('/api/superadmin/'))) {
      const response = await call(route, await session());
      if (response.status !== 403) passed.push(name(route));
    }
    expect(passed.sort()).toEqual(['GET /api/auth/me', 'POST /api/auth/change-pin']);
  });

  it('never lets answers be cached', async () => {
    expect((await call(routes[0]!)).headers.get('cache-control')).toBe('no-store');
  });
});
