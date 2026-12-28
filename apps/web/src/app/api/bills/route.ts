import { userRoute } from '@/server/route';
import { services } from '@/server/services';

export const GET = userRoute(async ({ user }) => ({ bills: await services().billing.ownBills(user) }));
