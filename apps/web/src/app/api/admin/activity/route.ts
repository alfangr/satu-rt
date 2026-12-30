import { activityQuerySchema } from '@satu-rt/shared';
import { adminRoute, parse } from '@/server/route';
import { services } from '@/server/services';

/** Who did what in this RT. `?filter=` narrows the kind, `?before=` asks for older entries. */
export const GET = adminRoute(({ request, user }) => {
  const { filter, before } = parse(activityQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
  return services().activity.page(user.rtId, filter, before);
});
