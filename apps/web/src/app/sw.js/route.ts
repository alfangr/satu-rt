import { serviceWorkerResponse } from '@satu-rt/ui/service-worker';

// Generated at build time, so every deployment is a new version.
export const dynamic = 'force-static';
const version = process.env.VERCEL_GIT_COMMIT_SHA ?? new Date().toISOString();

export const GET = () => serviceWorkerResponse(version, 'SatuRT');
