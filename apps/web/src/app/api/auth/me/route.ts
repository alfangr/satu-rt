import { toSessionUser } from '@/server/auth/auth.service';
import { userRoute } from '@/server/route';

export const GET = userRoute(({ user }) => toSessionUser(user), { allowPinChange: true });
