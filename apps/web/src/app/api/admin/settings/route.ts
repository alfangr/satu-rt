import { settingsSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(async ({ user }) => {
  const { adminRepository } = services();
  const [rtName, settings] = await Promise.all([adminRepository.getRtName(user.rtId), adminRepository.getSettings(user.rtId)]);
  return { rtName, settings };
});

export const PUT = adminRoute(async ({ request, user }) => {
  await services().adminRepository.saveSettings(user.id, await body(request, settingsSchema));
});
