import { userRoute, uuid } from '@/server/route';
import { services } from '@/server/services';

export const GET = userRoute(async ({ params, user }) => {
  const { number, bytes } = await services().receipts.pdf(user, uuid(params.paymentId));
  return new Response(new Uint8Array(bytes), {
    headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${number}.pdf"` },
  });
});
