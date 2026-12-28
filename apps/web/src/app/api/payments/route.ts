import { submitPaymentSchema } from '@satu-rt/shared';
import { body, userRoute } from '@/server/route';
import { services } from '@/server/services';

export const GET = userRoute(async ({ user }) => ({ payments: await services().payments.history(user) }));

export const POST = userRoute(async ({ request, user }) =>
  services().payments.submit(user, await body(request, submitPaymentSchema)),
);
