import { qrisSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(async ({ user }) => ({ url: await services().payments.qrisUrl(user.rtId) }));

export const PUT = adminRoute(async ({ request, user }) => {
  await services().payments.saveQris(user, (await body(request, qrisSchema)).path);
});
