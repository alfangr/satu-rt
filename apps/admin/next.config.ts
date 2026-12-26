import type { NextConfig } from 'next';

const apiUrl = process.env.API_URL ?? 'http://localhost:3002';

const config: NextConfig = {
  // Same-origin proxy so the session cookie is first-party.
  rewrites: async () => [{ source: '/api/:path*', destination: `${apiUrl}/:path*` }],
  transpilePackages: ['@satu-rt/ui'],
  devIndicators: false,
};

export default config;
