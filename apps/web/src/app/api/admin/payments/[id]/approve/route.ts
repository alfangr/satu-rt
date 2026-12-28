import { adminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const POST = adminRoute(async ({ params, user }) => {
  await services().payments.approve(user.id, uuid(params.id));
});
