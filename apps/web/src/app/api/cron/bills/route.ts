import { assertCronSecret } from '@/server/cron';
import { publicRoute } from '@/server/route';
import { services } from '@/server/services';

/** No user session: access is granted by CRON_SECRET only. */
export const GET = publicRoute(({ request }) => {
  assertCronSecret(request.headers.get('authorization'));
  return services().billing.issueCurrentBills();
});
