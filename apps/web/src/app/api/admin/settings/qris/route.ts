import { qrisSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(async () => ({ url: await services().payments.qrisUrl() }));

export const PUT = adminRoute(async ({ request, user }) => {
  await services().payments.saveQris(user.id, (await body(request, qrisSchema)).path);
});
