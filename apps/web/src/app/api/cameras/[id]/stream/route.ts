import { userRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const GET = userRoute(({ user, params }) => services().cctv.stream(user.rtId, uuid(params.id)));
