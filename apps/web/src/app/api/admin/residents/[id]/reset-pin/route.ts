import { adminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const POST = adminRoute(({ params, user }) => services().admin.resetPin(user.id, uuid(params.id)));
