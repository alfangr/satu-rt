import { attachmentUploadSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const POST = adminRoute(async ({ request }) =>
  services().cash.uploadUrl((await body(request, attachmentUploadSchema)).contentType),
);
