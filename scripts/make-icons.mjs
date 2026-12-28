// Draws the app icons. Run with `node scripts/make-icons.mjs` after changing the mark.
import { chromium } from 'playwright';

// A house with a tick: dues of a home, settled.
const mark = (color) => `<path d="M128 250 256 140l128 110M160 232v140h192V232M208 306l36 36 66-72"
  fill="none" stroke="${color}" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>`;
const [background, color] = ['#14503a', '#ffffff'];

const browser = await chromium.launch();
const page = await browser.newPage();
const files = [
  ['apps/web/public/icon-192.png', 192],
  ['apps/web/public/icon-512.png', 512],
  ['apps/web/src/app/icon.png', 64],
  ['apps/web/src/app/apple-icon.png', 180],
];
for (const [path, size] of files) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0"><svg width="${size}" height="${size}" viewBox="0 0 512 512">
    <rect width="512" height="512" fill="${background}"/>${mark(color)}</svg></body>`);
  await page.screenshot({ path });
}
await browser.close();
