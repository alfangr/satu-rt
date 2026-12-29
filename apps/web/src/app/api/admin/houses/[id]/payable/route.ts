import { adminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(({ params, user }) => services().payments.payableFor(user.rtId, uuid(params.id)));
