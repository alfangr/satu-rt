import { residentSchema } from '@satu-rt/shared';
import { adminRoute, body, uuid } from '@/server/route';
import { services } from '@/server/services';

export const POST = adminRoute(async ({ request, params, user }) =>
  services().admin.createResident(user.id, uuid(params.id), await body(request, residentSchema)),
);
