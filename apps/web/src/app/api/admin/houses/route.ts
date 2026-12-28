import { houseSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(() => services().adminRepository.listHouses());

export const POST = adminRoute(async ({ request, user }) => ({
  id: await services().adminRepository.saveHouse(user.id, null, await body(request, houseSchema)),
}));
