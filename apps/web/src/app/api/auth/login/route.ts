import { loginSchema } from '@satu-rt/shared';
import { toSessionUser } from '@/server/auth/auth.service';
import { sessionCookie } from '@/server/auth/session-cookie';
import { body, publicRoute } from '@/server/route';
import { services } from '@/server/services';

export const POST = publicRoute(async ({ request }) => {
  const input = await body(request, loginSchema);
  const { auth, sessions } = services();
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const user = await auth.login(input.phone, input.pin, forwarded || 'unknown');
  return Response.json(toSessionUser(user), { headers: { 'set-cookie': await sessionCookie(sessions, user) } });
});
