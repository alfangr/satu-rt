import { createPin } from '@/server/pin';
import { superadminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const POST = superadminRoute(async ({ params, user }) => {
  const { pin, pinHash } = await createPin();
  await services().superadminRepository.resetPin(user.id, uuid(params.id), pinHash);
  return { initialPin: pin };
});
