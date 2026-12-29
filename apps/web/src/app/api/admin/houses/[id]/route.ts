import { houseSchema } from '@satu-rt/shared';
import { AppError } from '@/server/database.error';
import { HttpStatus } from '@/server/http-status';
import { adminRoute, body, uuid } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(async ({ params, user }) => {
  const house = await services().adminRepository.findHouse(user.rtId, uuid(params.id));
  if (!house) throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
  return house;
});

export const PATCH = adminRoute(async ({ request, params, user }) => {
  const id = uuid(params.id);
  await services().adminRepository.saveHouse(user.id, id, await body(request, houseSchema));
});
