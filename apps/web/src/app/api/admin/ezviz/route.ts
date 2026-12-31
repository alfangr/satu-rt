import { ezvizAccountSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

/** The EZVIZ account of this RT. The secret can be written but never read. */
export const GET = adminRoute(async ({ user }) => ({ account: await services().cctv.account(user.rtId) }));

export const PUT = adminRoute(async ({ request, user }) => {
  const input = await body(request, ezvizAccountSchema);
  await services().cctv.connect(user.id, input);
});

export const DELETE = adminRoute(({ user }) => services().cctv.disconnect(user.id));
