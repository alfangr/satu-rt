import { deleteRtSchema, rtStatusSchema } from '@satu-rt/shared';
import { body, superadminRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const PATCH = superadminRoute(async ({ request, params, user }) => {
  const id = uuid(params.id);
  await services().superadminRepository.setRtActive(user.id, id, (await body(request, rtStatusSchema)).isActive);
});

export const DELETE = superadminRoute(async ({ request, params, user }) => {
  const id = uuid(params.id);
  const { name } = await body(request, deleteRtSchema);
  const { superadminRepository, storage } = services();
  const files = await superadminRepository.deleteRt(user.id, id, name);
  for (const bucket of ['proofs', 'assets', 'attachments'] as const) await storage.remove(bucket, files[bucket]);
});
