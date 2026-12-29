import type { z } from 'zod';
import { authorize, type Access } from './auth/access';
import type { TenantUser, UserRecord } from './auth/auth.repository';
import { AppError } from './database.error';
import { HttpStatus } from './http-status';
import { services } from './services';

type Params = Record<string, string>;
type Context = { request: Request; params: Params };
type Run<C> = (context: C) => unknown;

/** A returned Response is sent as is, `undefined` becomes 204, anything else is JSON. */
function handle(run: (context: Context) => Promise<unknown>) {
  return async (request: Request, segment?: { params?: Promise<Params> }): Promise<Response> => {
    let response: Response;
    try {
      const result = await run({ request, params: (await segment?.params) ?? {} });
      if (result instanceof Response) response = result;
      else response = result === undefined ? new Response(null, { status: 204 }) : Response.json(result);
    } catch (error) {
      if (error instanceof AppError) response = Response.json({ code: error.code }, { status: error.status });
      else {
        console.error(error);
        response = Response.json({ message: 'Internal server error' }, { status: 500 });
      }
    }
    // Answers hold personal and money data: no browser or proxy may keep them.
    response.headers.set('cache-control', 'no-store');
    return response;
  };
}

/** No session needed. Use for sign-in and for routes with their own secret. */
export const publicRoute = (run: Run<Context>) => handle(async (context) => run(context));

const signedIn = (run: Run<Context & { user: UserRecord }>, access: Access) =>
  handle(async (context) => {
    const { sessions, users } = services();
    const user = await authorize(access, context.request.headers.get('cookie'), sessions, users);
    return run({ ...context, user });
  });

/** The signed-in person's own account, superadmin included. Never for RT data. */
export const accountRoute = (run: Run<Context & { user: UserRecord }>) =>
  signedIn(run, { allowPinChange: true, allowNoRt: true });

/** Needs a session in an RT. This is the default for a new route. Take the RT from `user.rtId` only. */
export const userRoute = (run: Run<Context & { user: TenantUser }>, access: Omit<Access, 'allowNoRt'> = {}) =>
  // authorize refuses users without an RT unless allowNoRt is set, so rtId is present here.
  signedIn(run as Run<Context & { user: UserRecord }>, access);

/** For the owner of the service: registers RTs and their admins. Sees no resident or money data. */
export const superadminRoute = (run: Run<Context & { user: UserRecord }>) =>
  signedIn(run, { roles: ['SUPERADMIN'], allowNoRt: true });

export const adminRoute = (run: Run<Context & { user: TenantUser }>) => userRoute(run, { roles: ['ADMIN'] });

const invalid = () => new AppError('INVALID_INPUT', HttpStatus.BAD_REQUEST);

export function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw invalid();
  return result.data;
}

/** JSON only, so a form posted from another site is never read. */
export async function body<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  const json = request.headers.get('content-type')?.startsWith('application/json')
    ? await request.json().catch(() => undefined)
    : undefined;
  return parse(schema, json);
}

export function uuid(value: string | undefined): string {
  if (!value || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw invalid();
  return value;
}
