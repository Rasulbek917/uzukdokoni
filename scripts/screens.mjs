// Ko'rib chiqish uchun suratlar: node scripts/screens.mjs <papka> <kenglik> /yo'l [/yo'l ...]   (FULL=1 — butun sahifa, Y=800 — pastga surib, WAIT=ms)
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const [out, width, ...paths] = process.argv.slice(2);
const mobile = Number(width) < 768;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: Number(width), height: mobile ? 800 : 900 }, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: 1, storageState: process.env.STATE || undefined });
const page = await context.newPage();
page.on('console', (message) => message.type() === 'error' && console.log('  [konsol]', message.text().slice(0, 400)));
page.on('pageerror', (error) => console.log('  [xato]', error.message.slice(0, 400)));
for (const path of paths) {
  const response = await page.goto(`${process.env.BASE || 'http://localhost:3000'}${path.replace(/^\/?/, '/')}`, { waitUntil: 'load', timeout: 180_000 });
  await page.waitForTimeout(Number(process.env.WAIT || 1200));
  if (process.env.FULL) {
    const height = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < height; y += 600) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(160);
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(700);
  } else if (process.env.Y) {
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), Number(process.env.Y));
    await page.waitForTimeout(Number(process.env.WAIT || 1200));
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const name = `${path.replace(/[^\w-]+/g, '_').replace(/^_/, '') || 'home'}-${width}.png`;
  await page.screenshot({ path: `${out}/${name}`, fullPage: Boolean(process.env.FULL) });
  console.log(response?.status(), path, name, overflow > 0 ? `GORIZONTAL TOSHISH ${overflow}px` : '');
}
await browser.close();
