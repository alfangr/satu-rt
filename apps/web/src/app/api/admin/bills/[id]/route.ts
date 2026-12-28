import { adminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const DELETE = adminRoute(async ({ params, user }) => {
  await services().billing.deleteBill(user.id, uuid(params.id));
});
