/** Calls every API route as RT X while aiming at the data of RT Y. A new route fails the first test until it is covered. */
import { expect, request, test, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const base = 'http://localhost:3100';
const y = { house: '20000000-0000-4000-8000-000000000002', resident: '20000000-0000-4000-8000-00000000000c' };
const xHouse = '10000000-0000-4000-8000-000000000002';
const xChair = '10000000-0000-4000-8000-00000000000a';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const apiDir = join(process.cwd(), 'apps/web/src/app/api');
const routes = (readdirSync(apiDir, { recursive: true }) as string[])
  .filter((file) => file.endsWith(`${sep}route.ts`))
  .flatMap((file) => {
    const path = `/api/${relative(apiDir, join(apiDir, file, '..')).split(sep).join('/')}`;
    const source = readFileSync(join(apiDir, file), 'utf8');
    return [...source.matchAll(/export const (GET|POST|PUT|PATCH|DELETE)\b/g)].map((match) => `${match[1]} ${path}`);
  });

type Who = 'chair' | 'officer' | 'resident' | 'other' | 'otherResident';
const as = {} as Record<Who, APIRequestContext>;
const theirs = {} as {
  bills: string[]; arrear: string; pending: string; paid: string; entries: string[]; attachment: string;
  qris: string; camera: string; proof: string; expense: string; before: unknown;
};

async function signIn(phone: string) {
  const anonymous = await request.newContext({ baseURL: base });
  const response = await anonymous.post('/api/auth/login', { data: { phone, pin: '123456' } });
  expect(response.status(), phone).toBe(200);
  const cookie = response.headers()['set-cookie']!.split(';')[0]!;
  await anonymous.dispose();
  return request.newContext({ baseURL: base, extraHTTPHeaders: { cookie } });
}

async function get<T = any>(who: Who, url: string): Promise<T> {
  const response = await as[who].get(url);
  expect(response.status(), url).toBe(200);
  return response.json() as Promise<T>;
}

const send = async (who: Who, method: string, url: string, data?: unknown) =>
  (await as[who].fetch(url, { method, data: data as object, maxRedirects: 0 })).status();

/** Uploads a real file the way the app does, so a refusal can only be about who it belongs to. */
async function upload(who: Who, url: string, contentType: string) {
  const response = await as[who].post(url, { data: { contentType } });
  const target = (await response.json()) as { path: string; url: string };
  await as[who].put(target.url, { data: png, headers: { 'content-type': contentType } });
  return target.path;
}

/** Everything RT Y can see about itself. */
const snapshot = async () => {
  const urls = [
    '/api/admin/houses', '/api/admin/bills?year=2020', '/api/admin/bills/overdue', '/api/admin/payments', '/api/cash',
    '/api/admin/settings', '/api/admin/cameras', '/api/admin/ezviz', `/api/admin/houses/${y.house}/payments`,
  ];
  return Promise.all(urls.map((url) => get('other', url)));
};

const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()).slice(0, 7);
const none = (value: unknown) => {
  const text = JSON.stringify(value);
  for (const secret of [y.house, ...theirs.bills, theirs.pending, theirs.paid, ...theirs.entries, 'Resident Y', 'Y opening', 'Bank Y']) {
    expect(text).not.toContain(secret);
  }
};
const payment = () => ({ count: 1, idempotencyKey: randomUUID() });
const resident = { name: 'Intruder', phone: '081399999999', role: 'RESIDENT', isActive: true };
const ezvizKeys = (letter: string) => ({
  appKey: letter.repeat(32),
  appSecret: letter.repeat(32),
});
const cashEntry = { type: 'EXPENSE', category: 'OTHER', description: 'Sapu', amount: 1000, date: `${month}-01` };

/** A string says why a route has no data of another RT to aim at. */
const cases: Record<string, (() => Promise<unknown>) | string> = {
  'GET /api/health': 'returns no data',
  'GET /api/superadmin/rts': async () => expect(await send('chair', 'GET', '/api/superadmin/rts')).toBe(403),
  'POST /api/superadmin/rts': async () => expect(await send('chair', 'POST', '/api/superadmin/rts', {})).toBe(403),
  'PATCH /api/superadmin/rts/[id]': async () =>
    expect(await send('chair', 'PATCH', '/api/superadmin/rts/20000000-0000-4000-8000-000000000001', { isActive: false })).toBe(403),
  'DELETE /api/superadmin/rts/[id]': async () =>
    expect(await send('chair', 'DELETE', '/api/superadmin/rts/20000000-0000-4000-8000-000000000001', { name: 'RT Y' })).toBe(403),
  'PATCH /api/superadmin/admins/[id]': async () =>
    expect(await send('chair', 'PATCH', `/api/superadmin/admins/20000000-0000-4000-8000-00000000000a`, { position: 'OFFICER' })).toBe(403),
  'POST /api/superadmin/admins/[id]/reset-pin': async () =>
    expect(await send('chair', 'POST', '/api/superadmin/admins/20000000-0000-4000-8000-00000000000a/reset-pin')).toBe(403),
  'GET /api/cron/bills': 'needs the cron secret and takes no input',
  'POST /api/auth/logout': 'clears the own cookie',
  'POST /api/auth/change-pin': 'changes the own PIN only',
  'POST /api/auth/login': async () => {
    const anonymous = await request.newContext({ baseURL: base });
    // The chair of a switched off RT.
    const response = await anonymous.post('/api/auth/login', { data: { phone: '6281500000001', pin: '123456' } });
    expect(response.status()).toBe(401);
  },
  'GET /api/auth/me': async () => expect((await get('resident', '/api/auth/me')).name).toBe('Resident X'),
  'GET /api/bills': async () => none(await get('resident', '/api/bills')),
  'GET /api/cash': async () => {
    for (const who of ['chair', 'resident'] as const) {
      const book = await get(who, '/api/cash');
      none(book);
      expect(book.balance).toBe(0);
    }
  },
  'GET /api/cash/entries/[id]/attachment': async () => {
    expect(await send('other', 'GET', `/api/cash/entries/${theirs.expense}/attachment`)).toBe(302);
    for (const who of ['chair', 'resident'] as const) {
      expect(await send(who, 'GET', `/api/cash/entries/${theirs.expense}/attachment`)).toBe(404);
    }
  },
  'GET /api/receipts/[paymentId]': async () => {
    for (const who of ['chair', 'resident'] as const) expect(await send(who, 'GET', `/api/receipts/${theirs.paid}`)).toBe(404);
  },
  'GET /api/payments': async () => none(await get('resident', '/api/payments')),
  'GET /api/payments/options': async () => {
    const options = await get('resident', '/api/payments/options');
    none(options);
    expect(options.bank.name).toBe('Bank X');
    expect(options.months[0].amount).toBe(50000);
  },
  'POST /api/payments': async () => {
    const data = { ...payment(), expectedTotal: 50000, method: 'QRIS', proofPath: theirs.proof };
    expect(await send('resident', 'POST', '/api/payments', data)).toBe(400);
  },
  'POST /api/payments/upload-url': async () => {
    const path = await upload('resident', '/api/payments/upload-url', 'image/png');
    expect(path.startsWith(`10000000-0000-4000-8000-000000000001/${xHouse}/`)).toBe(true);
  },
  'GET /api/cameras': async () => {
    expect(await get('resident', '/api/cameras')).toEqual([]);
    expect(await get('chair', '/api/cameras')).toEqual([]);
  },
  'GET /api/cameras/[id]/stream': async () => {
    expect(await send('other', 'GET', `/api/cameras/${theirs.camera}/stream`)).toBe(200);
    for (const who of ['chair', 'resident'] as const) {
      expect(await send(who, 'GET', `/api/cameras/${theirs.camera}/stream`)).toBe(404);
    }
  },
  'GET /api/admin/ezviz': async () => expect(await get('chair', '/api/admin/ezviz')).toEqual({ account: null }),
  // RT X saves and removes its own account. The snapshot shows that RT Y keeps its keys.
  // RT X has no account yet, so it sees no camera of the account of RT Y.
  'GET /api/admin/ezviz/cameras': async () => {
    expect(await send('chair', 'GET', '/api/admin/ezviz/cameras')).toBe(503);
    expect(await get('other', '/api/admin/ezviz/cameras')).toHaveLength(1);
  },
  'PUT /api/admin/ezviz': async () =>
    expect(await send('chair', 'PUT', '/api/admin/ezviz', ezvizKeys('x'))).toBe(204),
  'DELETE /api/admin/ezviz': async () => expect(await send('chair', 'DELETE', '/api/admin/ezviz')).toBe(204),
  'GET /api/admin/cameras': async () => expect(await get('chair', '/api/admin/cameras')).toEqual([]),
  'POST /api/admin/cameras': async () =>
    expect(await send('chair', 'POST', '/api/admin/cameras', { name: 'Intruder', serial: 'YCAMERA01' })).toBe(409),
  'DELETE /api/admin/cameras/[id]': async () =>
    expect(await send('chair', 'DELETE', `/api/admin/cameras/${theirs.camera}`)).toBe(404),
  'GET /api/admin/activity': async () => none(await get('chair', '/api/admin/activity')),
  'GET /api/admin/bills': async () => {
    none(await get('chair', '/api/admin/bills?year=2020'));
    none(await get('chair', `/api/admin/bills?period=${month}`));
  },
  'POST /api/admin/bills': async () =>
    expect(await send('chair', 'POST', '/api/admin/bills', { houseIds: [xHouse, y.house], kind: 'DUES', periods: ['2019-01'], amount: 1 })).toBe(404),
  'GET /api/admin/bills/overdue': async () => none(await get('chair', '/api/admin/bills/overdue')),
  'DELETE /api/admin/bills/[id]': async () =>
    expect(await send('chair', 'DELETE', `/api/admin/bills/${theirs.arrear}`)).toBe(404),
  'POST /api/admin/cash': async () => {
    const data = { ...cashEntry, idempotencyKey: randomUUID(), attachmentPath: theirs.attachment };
    expect(await send('chair', 'POST', '/api/admin/cash', data)).toBe(400);
  },
  'POST /api/admin/cash/[id]/reverse': async () => {
    for (const id of theirs.entries) {
      expect(await send('chair', 'POST', `/api/admin/cash/${id}/reverse`, { reason: 'intrusion' })).toBe(404);
    }
  },
  'POST /api/admin/cash/upload-url': async () => {
    const path = await upload('chair', '/api/admin/cash/upload-url', 'application/pdf');
    expect(path.startsWith('10000000-0000-4000-8000-000000000001/expenses/')).toBe(true);
  },
  'GET /api/admin/houses': async () => {
    const houses = await get('chair', '/api/admin/houses');
    none(houses);
    expect(houses.map((house: { id: string }) => house.id)).toContain(xHouse);
  },
  // The same block and number as in RT Y is fine, and stays in RT X.
  'POST /api/admin/houses': async () =>
    expect(await send('chair', 'POST', '/api/admin/houses', { block: 'B', number: '2', isActive: true })).toBe(200),
  'GET /api/admin/houses/[id]': async () => expect(await send('chair', 'GET', `/api/admin/houses/${y.house}`)).toBe(404),
  'PATCH /api/admin/houses/[id]': async () =>
    expect(await send('chair', 'PATCH', `/api/admin/houses/${y.house}`, { block: 'Z', number: '9', isActive: false })).toBe(404),
  'GET /api/admin/houses/[id]/payable': async () =>
    expect(await get('chair', `/api/admin/houses/${y.house}/payable`)).toEqual([]),
  'GET /api/admin/houses/[id]/payments': async () =>
    expect(await get('chair', `/api/admin/houses/${y.house}/payments`)).toEqual({ payments: [] }),
  'POST /api/admin/houses/[id]/residents': async () =>
    expect(await send('chair', 'POST', `/api/admin/houses/${y.house}/residents`, resident)).toBe(404),
  // A number that belongs to RT Y is left alone, and the block and number of RT Y stay in RT X.
  'POST /api/admin/residents/import': async () => {
    const rows = [{ block: 'B', number: '2', name: 'Intruder', phone: '6281400000003' }];
    const response = await as.chair.post('/api/admin/residents/import', { data: { rows } });
    expect(await response.json()).toMatchObject({ added: [], skipped: [{ phone: '6281400000003' }] });
  },
  'PATCH /api/admin/residents/[id]': async () =>
    expect(await send('chair', 'PATCH', `/api/admin/residents/${y.resident}`, { ...resident, isActive: false })).toBe(404),
  'POST /api/admin/residents/[id]/reset-pin': async () => {
    expect(await send('chair', 'POST', `/api/admin/residents/${y.resident}/reset-pin`)).toBe(404);
    // Inside one RT, only the chair may take over another admin's account.
    expect(await send('officer', 'POST', `/api/admin/residents/${xChair}/reset-pin`)).toBe(403);
  },
  'PUT /api/admin/me/house': async () =>
    expect(await send('chair', 'PUT', '/api/admin/me/house', { houseId: y.house })).toBe(404),
  'GET /api/admin/payments': async () => none(await get('chair', '/api/admin/payments')),
  'GET /api/admin/payments/[id]': async () => expect(await send('chair', 'GET', `/api/admin/payments/${theirs.pending}`)).toBe(404),
  'POST /api/admin/payments/[id]/approve': async () =>
    expect(await send('chair', 'POST', `/api/admin/payments/${theirs.pending}/approve`)).toBe(404),
  'POST /api/admin/payments/[id]/reject': async () =>
    expect(await send('chair', 'POST', `/api/admin/payments/${theirs.pending}/reject`, { reason: 'intrusion' })).toBe(404),
  'POST /api/admin/payments/cash': async () => {
    const data = { ...payment(), expectedTotal: 90000, houseId: y.house };
    expect(await send('chair', 'POST', '/api/admin/payments/cash', data)).toBe(404);
  },
  'GET /api/admin/settings': async () => expect((await get('chair', '/api/admin/settings')).settings.rtName).toBe('RT X'),
  'PUT /api/admin/settings': async () => {
    const data = { rtName: 'RT X', feeAmount: 50000, dueDay: 10, bankName: 'Bank X', bankAccount: '111', bankHolder: '' };
    expect(await send('chair', 'PUT', '/api/admin/settings', data)).toBe(204);
  },
  'GET /api/admin/settings/qris': async () => expect(await get('chair', '/api/admin/settings/qris')).toEqual({ url: null }),
  'PUT /api/admin/settings/qris': async () =>
    expect(await send('chair', 'PUT', '/api/admin/settings/qris', { path: theirs.qris })).toBe(400),
  'POST /api/admin/settings/qris-upload-url': async () => {
    const path = await upload('chair', '/api/admin/settings/qris-upload-url', 'image/png');
    expect(path.startsWith('10000000-0000-4000-8000-000000000001/qris/')).toBe(true);
  },
};

test.beforeAll(async () => {
  as.chair = await signIn('6281300000001');
  as.officer = await signIn('6281300000002');
  as.resident = await signIn('6281300000003');
  as.other = await signIn('6281400000001');
  as.otherResident = await signIn('6281400000003');

  // Real files of RT Y, used by RT Y itself first so that they are known to be valid.
  theirs.qris = await upload('other', '/api/admin/settings/qris-upload-url', 'image/png');
  expect(await send('other', 'PUT', '/api/admin/settings/qris', { path: theirs.qris })).toBe(204);
  expect(await send('other', 'PUT', '/api/admin/ezviz', ezvizKeys('y'))).toBe(204);
  const camera = await as.other.post('/api/admin/cameras', { data: { name: 'Pos Y', serial: 'YCAMERA01' } });
  theirs.camera = (await camera.json()).id;
  theirs.proof = await upload('otherResident', '/api/payments/upload-url', 'image/png');
  theirs.attachment = await upload('other', '/api/admin/cash/upload-url', 'application/pdf');
  const data = { ...cashEntry, idempotencyKey: randomUUID(), attachmentPath: theirs.attachment };
  expect(await send('other', 'POST', '/api/admin/cash', data)).toBe(200);

  const bills = await get<{ id: string; status: string; period: string }[]>('other', '/api/admin/bills?year=2020');
  theirs.bills = bills.map((bill) => bill.id);
  theirs.arrear = bills.find((bill) => bill.period === '2020-03')!.id;
  theirs.pending = (await get('other', '/api/admin/payments'))[0].id;
  const { entries } = await get('other', '/api/cash');
  theirs.entries = entries.map((entry: { id: string }) => entry.id);
  theirs.paid = entries.find((entry: { category: string }) => entry.category === 'DUES').paymentId;
  theirs.expense = entries.find((entry: { hasAttachment: boolean }) => entry.hasAttachment).id;
  theirs.before = await snapshot();
});

test('every API route has an isolation case', () => {
  expect(Object.keys(cases).sort()).toEqual([...routes].sort());
});

for (const [route, run] of Object.entries(cases)) {
  if (typeof run === 'function') test(`another RT is out of reach: ${route}`, async () => void (await run()));
}

test('nothing of the other RT changed', async () => {
  expect(await snapshot()).toEqual(theirs.before);
});
