import { ownHouseSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const PUT = adminRoute(async ({ request, user }) => {
  const { houseId } = await body(request, ownHouseSchema);
  await services().adminRepository.setOwnHouse(user.id, houseId);
});
