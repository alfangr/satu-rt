import { importSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const POST = adminRoute(async ({ request, user }) => {
  const { rows } = await body(request, importSchema);
  return services().admin.importResidents(user.id, rows);
});
