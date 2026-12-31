import { adminRoute } from '@/server/route';
import { services } from '@/server/services';

/** The cameras in this RT's EZVIZ account. */
export const GET = adminRoute(({ user }) => services().cctv.cameras(user.rtId));
