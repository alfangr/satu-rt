import { publicRoute } from '@/server/route';
import { services } from '@/server/services';

/** Public on purpose: the sign-in screen shows which RT this is. Returns the name and nothing else. */
export const GET = publicRoute(async () => ({
  name: (await services().adminRepository.getSettings())?.rtName ?? null,
}));
