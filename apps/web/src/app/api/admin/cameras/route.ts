import { newCameraSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(({ user }) => services().cameras.adminList(user.rtId));

export const POST = adminRoute(async ({ request, user }) => {
  const input = await body(request, newCameraSchema);
  return { id: await services().cameras.add(user.id, input) };
});
