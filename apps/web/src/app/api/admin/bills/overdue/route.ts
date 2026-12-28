import { adminRoute } from '@/server/route';
import { services } from '@/server/services';

export const GET = adminRoute(() => services().billing.overdue());
