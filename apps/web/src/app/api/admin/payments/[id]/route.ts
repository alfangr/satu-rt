import { adminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(({ params, user }) => services().payments.detail(user.rtId, uuid(params.id)));
