import { uploadSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const POST = adminRoute(async ({ request }) =>
  services().payments.qrisUploadUrl((await body(request, uploadSchema)).contentType),
);
