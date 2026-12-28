import { userRoute } from '@/server/route';
import { services } from '@/server/services';

export const GET = userRoute(({ user }) => services().payments.options(user));
