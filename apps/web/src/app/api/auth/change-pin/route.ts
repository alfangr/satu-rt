import { changePinSchema } from '@satu-rt/shared';
import { toSessionUser } from '@/server/auth/auth.service';
import { sessionCookie } from '@/server/auth/session-cookie';
import { body, userRoute } from '@/server/route';
import { services } from '@/server/services';

export const POST = userRoute(
  async ({ request, user }) => {
    const input = await body(request, changePinSchema);
    const { auth, sessions } = services();
    const updated = await auth.changePin(user, input.currentPin, input.newPin);
    return Response.json(toSessionUser(updated), { headers: { 'set-cookie': await sessionCookie(sessions, updated) } });
  },
  { allowPinChange: true },
);
