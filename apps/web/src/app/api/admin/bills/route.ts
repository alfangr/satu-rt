import { arrearSchema, periodSchema } from '@satu-rt/shared';
import { adminRoute, body, parse } from '@/server/route';
import { services } from '@/server/services';

/** One month with `?period=YYYY-MM`, or a whole year with `?year=YYYY`. */
export const GET = adminRoute(({ request, user }) => {
  const query = new URL(request.url).searchParams;
  const year = query.get('year');
  if (year && /^20\d{2}$/.test(year)) return services().billingRepository.listByYear(user.rtId, year);
  return services().billingRepository.listByPeriod(user.rtId, parse(periodSchema, query.get('period')));
});

export const POST = adminRoute(async ({ request, user }) => {
  const { houseId, period, amount } = await body(request, arrearSchema);
  return services().billing.addArrear(user.id, houseId, period, amount);
});
