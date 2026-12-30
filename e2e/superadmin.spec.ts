/** The owner registers an RT, its chair takes over, and the RT can be switched off. */
import { expect, test, type Browser, type Page } from '@playwright/test';

const base = 'http://localhost:3100';
const dialog = (page: Page) => page.locator('dialog[open]');
const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${name}.png`, fullPage: true });

test.describe.configure({ mode: 'serial' });
let owner: Page;
let chair: Page;
let pin: string;

async function signIn(browser: Browser, phone: string, currentPin: string, newPin: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${base}/admin/login`);
  await page.getByLabel('Nomor HP').fill(phone);
  await page.getByLabel('PIN', { exact: true }).fill(currentPin);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await page.waitForURL(`${base}/admin/change-pin`);
  await page.getByLabel('PIN lama').fill(currentPin);
  await page.getByLabel('PIN baru', { exact: true }).fill(newPin);
  await page.getByLabel('Ulangi PIN baru').fill(newPin);
  await page.getByRole('button', { name: 'Simpan PIN baru' }).click();
  return page;
}

test('the superadmin lands on the list of RTs', async ({ browser }) => {
  owner = await signIn(browser, '081900000001', process.env.E2E_SUPERADMIN_PIN!, '192837');
  await owner.waitForURL(`${base}/admin/rts`);
  await expect(owner.getByRole('heading', { name: 'Daftar RT' })).toBeVisible();
  // RT data is not theirs to see, in the app or through the resident pages.
  expect(await owner.evaluate(async () => (await fetch('/api/cash')).status)).toBe(403);
  await owner.goto(`${base}/`);
  await owner.waitForURL(`${base}/admin/rts`);
});

test('the superadmin registers an RT with its chair', async () => {
  await owner.getByRole('button', { name: 'Tambah RT' }).click();
  await dialog(owner).getByLabel('Nama RT').fill('RT Baru');
  await dialog(owner).getByLabel('Nama pengurus pertama').fill('Ketua Baru');
  await dialog(owner).getByLabel('Nomor HP pengurus').fill('081900000002');
  await dialog(owner).getByLabel('Blok rumah pengurus').fill('a');
  await dialog(owner).getByLabel('Nomor rumah pengurus').fill('1');
  await dialog(owner).getByRole('button', { name: 'Simpan' }).click();
  pin = (await dialog(owner).getByTestId('initial-pin').textContent())!;
  await dialog(owner).getByRole('button', { name: 'Sudah dicatat' }).click();
  await expect(owner.getByRole('heading', { name: 'RT Baru' })).toBeVisible();
  await shot(owner, 'superadmin-phone');
  await owner.setViewportSize({ width: 1280, height: 800 });
  await shot(owner, 'superadmin-desktop');
});

test('the chair sees their RT and appoints a treasurer', async ({ browser }) => {
  chair = await signIn(browser, '081900000002', pin, '564738');
  await chair.waitForURL(`${base}/admin`);
  await chair.setViewportSize({ width: 1280, height: 800 });
  // The name shows before any settings are saved.
  await expect(chair.getByRole('complementary').getByText('RT Baru')).toBeVisible();
  await chair.goto(`${base}/admin/residents`);
  const houses = await chair.evaluate(async () => (await fetch('/api/admin/houses')).json());
  expect(houses).toHaveLength(1);
  await chair.goto(`${base}/admin/residents/${houses[0].id}`);
  await chair.getByRole('button', { name: 'Tambah warga' }).click();
  await dialog(chair).getByLabel('Nama').fill('Bendahara Baru');
  await dialog(chair).getByLabel('Nomor HP').fill('081900000003');
  await dialog(chair).getByRole('button', { name: /Peran/ }).click();
  await chair.getByRole('option', { name: 'Pengurus' }).click();
  await dialog(chair).getByRole('button', { name: /Jabatan/ }).click();
  await chair.getByRole('option', { name: 'Bendahara' }).click();
  await shot(chair, 'chair-appoints-treasurer');
  await dialog(chair).getByRole('button', { name: 'Simpan' }).click();
  pin = (await dialog(chair).getByTestId('initial-pin').textContent())!;
  await dialog(chair).getByRole('button', { name: 'Sudah dicatat' }).click();
  await expect(chair.getByText('Bendahara', { exact: true })).toBeVisible();
});

test('an admin links their own house', async () => {
  const previous = chair.url();
  await chair.goto(`${base}/admin/settings`);
  const card = chair.locator('section').filter({ has: chair.getByRole('heading', { name: 'Rumah saya' }) });
  const save = card.getByRole('button', { name: 'Simpan rumah' });
  const me = () => chair.evaluate(async () => (await fetch('/api/auth/me')).json());
  for (const [option, house] of [['Belum terhubung', null], ['Blok A No. 1', { block: 'A', number: '1' }]] as const) {
    await card.getByRole('button', { name: /Rumah/ }).first().click();
    await chair.getByRole('option', { name: option }).click();
    await save.click();
    await expect(save).toBeDisabled();
    await expect.poll(async () => (await me()).house).toEqual(house);
  }
  await shot(chair, 'own-house');
  await chair.goto(previous);
});

test('an admin who is not the chair cannot manage admins', async ({ browser }) => {
  const treasurer = await signIn(browser, '081900000003', pin, '102938');
  await treasurer.waitForURL(`${base}/admin`);
  await treasurer.goto(chair.url());
  const people = treasurer.getByRole('list', { name: 'Warga di rumah ini' });
  await expect(people.getByText('Ketua RT')).toBeVisible();
  // Only their own name can be edited, and no admin PIN can be reset.
  await expect(people.getByRole('button', { name: 'Ubah' })).toHaveCount(1);
  await expect(people.getByRole('button', { name: 'Reset PIN' })).toHaveCount(0);
  await treasurer.context().close();
});

test('switching the RT off signs its users out', async () => {
  const panel = owner.locator('section').filter({ has: owner.getByRole('heading', { name: 'RT Baru' }) });
  await panel.getByRole('button', { name: 'Nonaktifkan' }).click();
  await dialog(owner).getByRole('button', { name: 'Nonaktifkan' }).click();
  await expect(owner.getByRole('heading', { name: 'RT Baru (nonaktif)' })).toBeVisible();
  await chair.reload();
  await chair.waitForURL(`${base}/admin/login`);
});

test('the superadmin deletes a switched off RT after typing its name', async () => {
  const panel = owner.locator('section').filter({ has: owner.getByRole('heading', { name: 'RT Baru (nonaktif)' }) });
  await panel.getByRole('button', { name: 'Hapus' }).click();
  const confirm = dialog(owner).getByRole('button', { name: 'Hapus permanen' });
  await expect(confirm).toBeDisabled();
  await dialog(owner).getByLabel('Ketik nama RT untuk konfirmasi').fill('RT Baru');
  await shot(owner, 'superadmin-delete-rt');
  await confirm.click();
  await expect(owner.getByText('RT dihapus')).toBeVisible();
  await expect(owner.getByRole('heading', { name: /RT Baru/ })).toHaveCount(0);
});
