import { rejectSchema } from '@satu-rt/shared';
import { adminRoute, body, uuid } from '@/server/route';
import { services } from '@/server/services';

export const POST = adminRoute(async ({ request, params, user }) => {
  const id = uuid(params.id);
  await services().payments.reject(user.id, id, (await body(request, rejectSchema)).reason);
});
