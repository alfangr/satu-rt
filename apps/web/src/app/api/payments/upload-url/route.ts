import { uploadSchema } from '@satu-rt/shared';
import { body, userRoute } from '@/server/route';
import { services } from '@/server/services';

export const POST = userRoute(async ({ request, user }) =>
  services().payments.proofUploadUrl(user, (await body(request, uploadSchema)).contentType),
);
