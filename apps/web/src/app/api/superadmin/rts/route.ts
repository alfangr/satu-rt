import { newRtSchema } from '@satu-rt/shared';
import { createPin } from '@/server/pin';
import { body, superadminRoute } from '@/server/route';
import { services } from '@/server/services';

export const GET = superadminRoute(() => services().superadminRepository.listRts());

export const POST = superadminRoute(async ({ request, user }) => {
  const input = await body(request, newRtSchema);
  const { pin, pinHash } = await createPin();
  return { id: await services().superadminRepository.createRt(user.id, input, pinHash), initialPin: pin };
});
