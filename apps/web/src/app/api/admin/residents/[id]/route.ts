import { residentSchema } from '@satu-rt/shared';
import { adminRoute, body, uuid } from '@/server/route';
import { services } from '@/server/services';

export const PATCH = adminRoute(async ({ request, params, user }) => {
  const id = uuid(params.id);
  await services().admin.updateResident(user.id, id, await body(request, residentSchema));
});
