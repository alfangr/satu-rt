import { positionSchema } from '@satu-rt/shared';
import { body, superadminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const PATCH = superadminRoute(async ({ request, params, user }) => {
  const id = uuid(params.id);
  await services().superadminRepository.setPosition(user.id, id, (await body(request, positionSchema)).position);
});
