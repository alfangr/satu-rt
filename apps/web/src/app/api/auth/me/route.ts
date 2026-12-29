import { toSessionUser } from '@/server/auth/auth.service';
import { accountRoute } from '@/server/route';

export const GET = accountRoute(({ user }) => toSessionUser(user));
