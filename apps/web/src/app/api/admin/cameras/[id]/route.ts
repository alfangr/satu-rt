import { adminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const DELETE = adminRoute(({ user, params }) => services().cameras.remove(user.id, uuid(params.id)));
