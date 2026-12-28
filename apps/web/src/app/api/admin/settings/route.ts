import { settingsSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(async () => ({ settings: await services().adminRepository.getSettings() }));

export const PUT = adminRoute(async ({ request, user }) => {
  await services().adminRepository.saveSettings(user.id, await body(request, settingsSchema));
});
