import { adminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(async ({ params }) => ({
  payments: await services().paymentsRepository.listByHouse(uuid(params.id)),
}));
