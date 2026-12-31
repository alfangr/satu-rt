import { expect, test, type Browser, type Page } from '@playwright/test';
import { readSheet } from 'read-excel-file/node';
import writeXlsxFile from 'write-excel-file/node';

const resident = 'http://localhost:3100';
const admin = `${resident}/admin`;
const home = (base: string) => (base === resident ? `${base}/` : base);
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const photo = { name: 'proof.png', mimeType: 'image/png', buffer: png };

test.describe.configure({ mode: 'serial' });

const pages: Record<string, Page> = {};
const dialog = (page: Page) => page.locator('dialog[open]');

/** Signs in with the sample PIN and sets a new one, as every first sign-in does. */
async function firstSignIn(browser: Browser, base: string, phone: string, newPin: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${base}/login`);
  await page.getByLabel('Nomor HP').fill(phone);
  await page.getByLabel('PIN', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Masuk' }).click();
  await page.waitForURL(`${base}/change-pin`);
  await page.getByLabel('PIN lama').fill('123456');
  await page.getByLabel('PIN baru', { exact: true }).fill(newPin);
  await page.getByLabel('Ulangi PIN baru').fill(newPin);
  await page.getByRole('button', { name: 'Simpan PIN baru' }).click();
  await page.waitForURL(home(base));
  return page;
}

const status = (page: Page, url: string, method = 'GET') =>
  page.evaluate(async ([u, m]) => (await fetch(u!, { method: m })).status, [url, method]);
const cash = (page: Page) => page.evaluate(async () => (await fetch('/api/cash')).json());

test('first sign-in forces a new PIN', async ({ browser }) => {
  pages.admin = await firstSignIn(browser, admin, '081200000001', '246810');
  pages.resident = await firstSignIn(browser, resident, '081200000002', '135790');
  pages.neighbour = await firstSignIn(browser, resident, '081200000003', '975310');
});

test('admin records the opening balance', async () => {
  const page = pages.admin!;
  await page.goto(`${admin}/cash`);
  await page.getByRole('button', { name: 'Isi saldo awal' }).click();
  await dialog(page).getByLabel('Nominal (Rp)').fill('1000000');
  await dialog(page).getByRole('button', { name: 'Simpan', exact: true }).click();
  await dialog(page).getByRole('button', { name: 'Ya, simpan' }).click();
  await expect(page.getByText('Saldo awal disimpan')).toBeVisible();
});

test('resident pays with a proof, admin approves once', async () => {
  const page = pages.resident!;
  await page.getByRole('link', { name: 'Bayar iuran' }).click();
  await page.locator('input[type=file]').setInputFiles(photo);
  await page.getByRole('button', { name: 'Kirim bukti' }).click();
  await dialog(page).getByRole('button', { name: 'Kirim' }).click();
  await expect(page.getByText('Bukti terkirim')).toBeVisible();

  const queue = pages.admin!;
  await queue.goto(`${admin}/verification`);
  const id = await queue.evaluate(async () => (await (await fetch('/api/admin/payments')).json())[0].id);
  const results = await queue.evaluate(
    (payment) => Promise.all(Array.from({ length: 5 }, () => fetch(`/api/admin/payments/${payment}/approve`, { method: 'POST' }).then((r) => r.status))),
    id,
  );
  expect(results.sort()).toEqual([204, 409, 409, 409, 409]);
  expect((await cash(queue)).balance).toBe(1_150_000);
});

test('a receipt is for its own house only, and residents cannot write', async () => {
  const page = pages.resident!;
  const dues = (await cash(page)).entries.find((entry: { category: string }) => entry.category === 'DUES');
  expect(dues.recordedBy).toBeUndefined();
  const receipt = await page.request.get(`${resident}/api/receipts/${dues.paymentId}`);
  expect(receipt.headers()['content-type']).toBe('application/pdf');
  expect(await status(pages.neighbour!, `/api/receipts/${dues.paymentId}`)).toBe(404);
  expect(await status(page, '/api/admin/houses')).toBe(403);
  expect(await status(page, '/api/admin/cash', 'POST')).toBe(403);
});

test('anyone holding a receipt can check it, without signing in', async ({ browser }) => {
  const paymentId = (await cash(pages.resident!)).entries.find((entry: { category: string }) => entry.category === 'DUES').paymentId;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${resident}/verify/${paymentId}`);
  await expect(page.getByRole('heading', { name: 'Kuitansi sah' })).toBeVisible();
  await expect(page.getByText('Blok A No. 2')).toBeVisible();
  await page.screenshot({ path: 'test-results/shots/verify-valid.png', fullPage: true });
  for (const id of ['00000000-0000-4000-8000-000000000000', 'anything']) {
    await page.goto(`${resident}/verify/${id}`);
    await expect(page.getByRole('heading', { name: 'Kuitansi tidak ditemukan' })).toBeVisible();
  }
  const receipt = await pages.resident!.request.get(`${resident}/api/receipts/${paymentId}`);
  (await import('node:fs')).writeFileSync('test-results/shots/receipt.pdf', await receipt.body());
  await context.close();
});

test('a rejected payment stays in the resident history', async () => {
  const page = pages.neighbour!;
  await page.goto(`${resident}/`);
  await page.getByRole('link', { name: /Bayar/ }).click();
  await page.locator('input[type=file]').setInputFiles(photo);
  await page.getByRole('button', { name: 'Kirim bukti' }).click();
  await dialog(page).getByRole('button', { name: 'Kirim' }).click();
  await expect(page.getByText('Bukti terkirim')).toBeVisible();

  await pages.admin!.evaluate(async () => {
    const [{ id }] = await (await fetch('/api/admin/payments')).json();
    await fetch(`/api/admin/payments/${id}/reject`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reason: 'Foto buram' }),
    });
  });

  await page.goto(`${resident}/`);
  await expect(page.getByRole('list', { name: 'Tagihan berjalan' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Bukti bayar ditolak/ })).toBeVisible();
  await page.screenshot({ path: 'test-results/shots/rejected-home.png', fullPage: true });
  await page.getByRole('link', { name: /Bukti bayar ditolak/ }).click();
  await page.waitForURL(`${resident}/bills?tab=history`);
  const history = page.getByRole('list', { name: 'Riwayat pembayaran' });
  await expect(history.getByText('Ditolak')).toBeVisible();
  await expect(history.getByText('Alasan: Foto buram')).toBeVisible();
  await expect(history.getByRole('link', { name: 'Lihat kuitansi' })).toHaveCount(0);
  await expect(history.getByRole('link', { name: 'Unggah ulang' })).toBeVisible();
  await page.screenshot({ path: 'test-results/shots/payment-history.png', fullPage: true });
  await page.getByRole('button', { name: 'Tagihan', exact: true }).click();
  await expect(history).toHaveCount(0);
});

test('a resident cannot use the admin app', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${admin}/login`);
  await page.getByLabel('Nomor HP').fill('081200000002');
  await page.getByLabel('PIN', { exact: true }).fill('135790');
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page.getByRole('heading', { name: 'Khusus pengurus' })).toBeVisible();
  await page.context().close();
});

test('the monthly job needs its secret', async ({ request }) => {
  expect((await request.get('http://localhost:3100/api/cron/bills')).status()).toBe(401);
  const run = await request.get('http://localhost:3100/api/cron/bills', {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  expect((await run.json()).created).toBe(0);
});

test('an admin charges every house extra, on top of the paid month', async () => {
  const page = pages.admin!;
  await page.goto(`${admin}/bills`);
  const add = async () => {
    await page.getByRole('button', { name: 'Tambah tagihan' }).click();
    await dialog(page).getByRole('button', { name: /Jenis/ }).click();
    await page.getByRole('option', { name: 'Tambahan iuran' }).click();
    await dialog(page).getByLabel('Nominal per rumah per bulan (Rp)').fill('20000');
    await dialog(page).getByRole('checkbox', { name: /Pilih semua/ }).check();
    // Two months show in the summary; only the running one is saved.
    const earlier = dialog(page).getByRole('group', { name: /Bulan tagihan/ }).getByRole('checkbox').nth(1);
    await earlier.check();
    await dialog(page).getByRole('button', { name: 'Simpan tagihan' }).click();
    await expect(dialog(page).getByText(/3 rumah, 2 bulan/)).toBeVisible();
    await dialog(page).screenshot({ path: 'test-results/shots/extra-dues-form.png' });
    await earlier.uncheck();
    await dialog(page).getByRole('button', { name: 'Simpan tagihan' }).click();
    await dialog(page).getByRole('button', { name: 'Ya, simpan' }).click();
  };
  await add();
  await expect(page.getByText(/3 tagihan disimpan/)).toBeVisible();
  // A second time charges nobody.
  await add();
  await expect(dialog(page).getByRole('alert')).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Tutup' }).click();

  const resident_ = pages.resident!;
  await resident_.goto(`${resident}/`);
  await expect(resident_.getByRole('list', { name: 'Tagihan berjalan' }).getByText(/^Tambahan /)).toBeVisible();
  await resident_.screenshot({ path: 'test-results/shots/extra-dues-resident.png', fullPage: true });
  await resident_.getByRole('link', { name: 'Bayar iuran' }).click();
  await expect(resident_.getByRole('checkbox', { name: /Tambahan/ })).toBeChecked();
});

test('an admin imports residents from the template', async ({ request }) => {
  const page = pages.admin!;
  await page.goto(`${admin}/residents`);
  await page.getByRole('button', { name: 'Impor Excel' }).click();
  const downloaded = page.waitForEvent('download');
  await dialog(page).getByRole('button', { name: 'Unduh template' }).click();
  const template = await downloaded;
  expect(template.suggestedFilename()).toBe('template-warga.xlsx');
  const examples = await readSheet(await template.path());
  expect(examples).toHaveLength(4);

  // Fill the sheet the way a person would, with a number cell that lost its leading zero.
  const rows = [['Blok', 'Nomor', 'Nama', 'Nomor HP'], ['C', '1', 'Warga Impor', 81377777771], ['C', '1', 'Sudah Ada', '081200000002'], ...examples.slice(1).map((row) => row.map(String))];
  const data = rows.map((row) => row.map((value) => ({ value, type: typeof value === 'number' ? Number : String })));
  const buffer = await writeXlsxFile(data).toBuffer();
  await dialog(page).getByLabel('File Excel').setInputFiles({ name: 'warga.xlsx', mimeType: 'application/octet-stream', buffer });
  await dialog(page).getByRole('button', { name: 'Impor 2 warga' }).click();
  await expect(dialog(page).getByText('1 warga ditambahkan, 1 dilewati')).toBeVisible();
  await expect(dialog(page).getByRole('button', { name: 'Selesai' })).toBeDisabled();

  await dialog(page).getByRole('button', { name: 'Tutup' }).click();
  await expect(dialog(page).getByRole('alert')).toHaveText('Unduh daftar PIN dulu sebelum menutup.');
  const pins = page.waitForEvent('download');
  await dialog(page).getByRole('button', { name: 'Unduh daftar PIN' }).click();
  const sheet = await readSheet(await (await pins).path());
  expect(sheet[1]!.slice(0, 4)).toEqual(['C', '1', 'Warga Impor', '081377777771']);
  await dialog(page).screenshot({ path: 'test-results/shots/import-done.png' });
  await dialog(page).getByRole('button', { name: 'Selesai' }).click();

  // The downloaded PIN signs the new resident in.
  const login = await request.post(`${resident}/api/auth/login`, { data: { phone: '081377777771', pin: sheet[1]![4] } });
  expect(login.status()).toBe(200);
});

test('an admin reads who did what', async () => {
  const page = pages.admin!;
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${admin}/activity`);
  const log = page.getByRole('main');
  await expect(log.getByText('menyetujui pembayaran').first()).toBeVisible();
  await expect(log.getByText('menolak pembayaran')).toBeVisible();
  await expect(log.getByText('Alasan: Foto buram')).toBeVisible();
  await expect(log.getByText('menambah 3 tagihan')).toBeVisible();
  await expect(log.getByText(/Blok A No. 2, November 2026/).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/shots/activity.png', fullPage: true });
  expect(await status(pages.resident!, '/api/admin/activity')).toBe(403);
});

test('a camera added by an admin appears in the resident menu', async () => {
  const page = pages.admin!;
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${admin}/cctv`);
  await page.getByRole('button', { name: 'Tambah kamera' }).click();
  // Not connected yet: the admin is asked what they can see, and only then for keys.
  const press = (name: string | RegExp) => dialog(page).getByRole('button', { name }).click();
  await press(/^Belum ada/);
  await expect(dialog(page).getByRole('button', { name: 'Kamera sudah terpasang, lanjutkan' })).toBeVisible();
  await press('Kembali');
  await press(/^Sudah ada/);
  await press(/^Merek lain/);
  await expect(dialog(page).getByText('baru bisa menampilkan kamera Ezviz')).toBeVisible();
  await press('Kembali');
  await press(/^Ezviz/);
  await press('Saya sudah punya dua kodenya');
  await dialog(page).getByLabel('AppKey').fill('wrong'.padEnd(32, '0'));
  await dialog(page).getByLabel('AppSecret').fill('s'.repeat(32));
  await dialog(page).getByRole('button', { name: 'Hubungkan' }).click();
  await expect(dialog(page).getByText('Ezviz menolak kunci ini.')).toBeVisible();
  await dialog(page).getByLabel('AppKey').fill('key1'.padEnd(32, '9'));
  await dialog(page).getByRole('button', { name: 'Hubungkan' }).click();
  // Then the cameras of the account, to pick from.
  await dialog(page).getByRole('button', { name: /Gerbang/ }).click();
  await dialog(page).getByLabel('Nama lokasi').fill('Pos satpam');
  await dialog(page).getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByText('Nomor seri ABC123456')).toBeVisible();
  await expect(page.getByText('AppKey berakhiran 9999')).toBeVisible();
  await page.screenshot({ path: 'test-results/shots/admin-cctv.png', fullPage: true });

  const resident = pages.resident!;
  await resident.goto('http://localhost:3100/');
  await resident.getByRole('navigation', { name: 'Menu utama' }).getByRole('link', { name: 'CCTV' }).click();
  await resident.getByRole('button', { name: /Pos satpam/ }).click();
  await expect(resident.getByRole('button', { name: 'Tutup video' })).toBeVisible();
  await resident.screenshot({ path: 'test-results/shots/resident-cctv.png' });
  await resident.getByRole('button', { name: 'Tutup video' }).click();
  await expect(resident.getByText('Pilih lokasi untuk menonton.')).toBeVisible();
  expect(await status(resident, '/api/admin/cameras')).toBe(403);
  expect(await status(resident, '/api/admin/ezviz')).toBe(403);

});

test('an admin moves between the dashboard and the resident view', async () => {
  const page = pages.admin!;
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(admin);
  for (const [link, path] of [['Verifikasi', 'verification'], ['Tagihan', 'bills'], ['Kas', 'cash'], ['Warga', 'residents'], ['Pengaturan', 'settings']]) {
    await page.getByRole('navigation', { name: 'Menu utama' }).getByRole('link', { name: link, exact: link !== 'Verifikasi' }).click();
    await page.waitForURL(`${admin}/${path}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  await page.getByRole('link', { name: 'Tampilan warga' }).click();
  await page.getByRole('link', { name: 'Akun' }).click();
  await page.getByRole('link', { name: 'Buka dashboard pengurus' }).click();
  await page.waitForURL(admin);
});

test('the app is installable, works offline as a notice and stores nothing', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  for (const base of [admin, resident]) {
    await page.goto(`${base}/login`);
    await expect(page.getByText('Cara memasang di HP')).toBeVisible();
    await expect(page.locator('link[rel=manifest]')).toHaveCount(1);
    await expect(page.locator('link[rel=apple-touch-icon]')).toHaveCount(1);
  }

  const manifest = await (await page.request.get(`${resident}/manifest.webmanifest`)).json();
  expect(manifest.display).toBe('standalone');
  for (const icon of manifest.icons) expect((await page.request.get(resident + icon.src)).status()).toBe(200);

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve));
    }
  });
  expect(await page.evaluate(() => caches.keys())).toEqual([]);

  await context.setOffline(true);
  await page.goto(`${admin}/cash`);
  await expect(page.getByRole('heading', { name: 'Tidak ada koneksi' })).toBeVisible();
  await context.close();
});
