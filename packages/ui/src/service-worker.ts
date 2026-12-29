/**
 * The service worker of the app. It deliberately stores nothing: no page, no API
 * response, so no personal or cash data stays on the device. It only shows an offline
 * notice and waits before replacing an older version, so the user decides when.
 */
const offlinePage = (name: string) => `<!doctype html><html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Tidak ada koneksi</title>
<style>body{margin:0;background:#f1f6f4;color:#17231f;font:18px/1.5 system-ui,sans-serif}
main{max-width:430px;margin:0 auto;padding:48px 24px}h1{font-size:24px}
button{min-height:52px;width:100%;border:0;border-radius:999px;background:#1f5e55;color:#fff;font:inherit;font-weight:700}</style>
</head><body><main><p>${name}</p><h1>Tidak ada koneksi</h1>
<p>Data tidak disimpan di HP, jadi perlu internet untuk melihat tagihan dan kas.</p>
<button onclick="location.reload()">Coba lagi</button></main></body></html>`;

export function serviceWorkerResponse(version: string, name: string): Response {
  const script = `// ${name} ${version}
const OFFLINE = ${JSON.stringify(offlinePage(name))};
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('message', (event) => { if (event.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() =>
    new Response(OFFLINE, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } })));
});
`;
  return new Response(script, { headers: { 'content-type': 'application/javascript; charset=utf-8' } });
}
