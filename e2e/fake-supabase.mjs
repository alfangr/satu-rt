// Stands in for Supabase in e2e tests: forwards /rest/v1 to PostgREST and keeps Storage files in memory.
import http from 'node:http';
const files = new Map();
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,POST,OPTIONS' };
const json = (r, status, body) => { r.writeHead(status, { ...cors, 'content-type': 'application/json' }); r.end(JSON.stringify(body)); };
http.createServer((q, r) => {
  const url = new URL(q.url, 'http://x');
  if (url.pathname.startsWith('/storage/v1/')) {
    const path = url.pathname.slice('/storage/v1'.length);
    if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
    const chunks = [];
    q.on('data', (c) => chunks.push(c));
    q.on('end', () => {
      let m;
      if ((m = path.match(/^\/object\/upload\/sign\/(.+)$/))) {
        if (q.method === 'POST') return json(r, 200, { url: `/object/upload/sign/${m[1]}?token=t` });
        files.set(m[1], { body: Buffer.concat(chunks), type: q.headers['content-type'] });
        return json(r, 200, { Key: m[1] });
      }
      if ((m = path.match(/^\/object\/info\/(.+)$/))) {
        const f = files.get(m[1]);
        return f ? json(r, 200, { size: f.body.length, content_type: f.type }) : json(r, 400, { message: 'not found' });
      }
      if ((m = path.match(/^\/object\/sign\/(.+)$/))) {
        if (q.method === 'POST') return json(r, 200, { signedURL: `/object/sign/${m[1]}?token=t` });
        const f = files.get(m[1]);
        if (!f) return json(r, 404, {});
        r.writeHead(200, { ...cors, 'content-type': f.type });
        return r.end(f.body);
      }
      if (q.method === 'DELETE' && (m = path.match(/^\/object\/([^/]+)$/))) {
        for (const name of JSON.parse(Buffer.concat(chunks).toString()).prefixes) files.delete(`${m[1]}/${name}`);
        return json(r, 200, []);
      }
      json(r, 404, { message: 'unknown storage route ' + path });
    });
    return;
  }
  // EZVIZ too: its token call, so that connecting an account can be tested.
  if (url.pathname === '/api/lapp/token/get') {
    let form = '';
    q.on('data', (c) => (form += c));
    q.on('end', () => {
      if (new URLSearchParams(form).get('appKey').startsWith('wrong')) return json(r, 200, { code: '10017', msg: 'appKey does not exist' });
      json(r, 200, { code: '200', data: { accessToken: 'fake', expireTime: Date.now() + 86_400_000 } });
    });
    return;
  }
  if (url.pathname === '/api/lapp/camera/list') {
    q.resume();
    q.on('end', () => json(r, 200, { code: '200', data: [{ deviceSerial: 'ABC123456', channelName: 'Gerbang', status: 1, isEncrypt: 0 }] }));
    return;
  }
  const up = http.request({ host: '127.0.0.1', port: 54330, method: q.method, path: q.url.replace(/^\/rest\/v1/, ''), headers: q.headers }, (s) => { r.writeHead(s.statusCode, s.headers); s.pipe(r); });
  up.on('error', () => { r.writeHead(502); r.end(); });
  q.pipe(up);
}).listen(54331, '127.0.0.1');
