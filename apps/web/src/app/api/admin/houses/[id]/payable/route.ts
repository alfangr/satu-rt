import { adminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(({ params }) => services().payments.payableFor(uuid(params.id)));
