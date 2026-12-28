import type { NextConfig } from 'next';

const config: NextConfig = {
  headers: async () => [{ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }],
  transpilePackages: ['@satu-rt/ui'],
  devIndicators: false,
};

export default config;
