import { adminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(async ({ params, user }) => ({
  payments: await services().paymentsRepository.listByHouse(user.rtId, uuid(params.id)),
}));
