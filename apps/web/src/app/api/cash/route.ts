import { monthSchema } from '@satu-rt/shared';
import { parse, userRoute } from '@/server/route';
import { services } from '@/server/services';

/** Read access for every signed-in user. */
export const GET = userRoute(({ request, user }) => {
  const month = new URL(request.url).searchParams.get('month');
  return services().cash.month(user.role, month === null ? undefined : parse(monthSchema, month));
});
