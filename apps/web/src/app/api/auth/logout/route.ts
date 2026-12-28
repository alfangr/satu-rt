import { expiredCookie } from '@/server/auth/session-cookie';
import { publicRoute } from '@/server/route';

export const POST = publicRoute(() => new Response(null, { status: 204, headers: { 'set-cookie': expiredCookie() } }));
