import { cashEntrySchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const POST = adminRoute(async ({ request, user }) => services().cash.add(user.id, await body(request, cashEntrySchema)));
