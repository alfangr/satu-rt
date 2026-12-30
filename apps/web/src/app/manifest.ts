import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SatuRT',
    short_name: 'SatuRT',
    description: 'Iuran dan kas RT',
    lang: 'id',
    start_url: '/',
    display: 'standalone',
    background_color: '#f1f6f4',
    theme_color: '#1f5e55',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
