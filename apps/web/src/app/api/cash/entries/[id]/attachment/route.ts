import { userRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

/** Redirects to a short-lived link, so a plain link in the page can open the file. */
export const GET = userRoute(async ({ params, user }) => {
  const { url } = await services().cash.attachmentUrl(user.rtId, uuid(params.id));
  return new Response(null, { status: 302, headers: { location: url } });
});
