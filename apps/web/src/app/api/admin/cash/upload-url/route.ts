import { attachmentUploadSchema } from '@satu-rt/shared';
import { adminRoute, body } from '@/server/route';
import { services } from '@/server/services';

export const POST = adminRoute(async ({ request, user }) =>
  services().cash.uploadUrl(user.rtId, (await body(request, attachmentUploadSchema)).contentType),
);
