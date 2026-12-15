import { expect, test } from '@playwright/test';
import { ADMIN_STATE } from './global-setup';
import { noOverflow, openProduct, stockedVariant } from './helpers';

test('asosiy sahifalar 320 va 430 px da toshmaydi', async ({ page }) => {
  test.setTimeout(600_000);
  const { product } = await stockedVariant();
  for (const width of [320, 430]) {
    await page.setViewportSize({ width, height: 780 });
    for (const path of ['/', '/catalog', `/product/${product.slug}`, '/custom-ring', '/collections', '/ru/login', '/stores', '/en/about']) {
      await page.goto(path);
      await noOverflow(page);
    }
  }
});

test('filtrlar pastdan ochiladi va qo‘llanadi', async ({ page }) => {
  await page.goto('/catalog');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: /^Filtrlar/ }).first().click();
  const sheet = page.getByRole('dialog');
  await sheet.getByText('Chegirmada', { exact: true }).first().click();
  await sheet.getByRole('button', { name: /ta taqinchoqni ko‘rsatish/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/sale=1/);
});

test('pastda qotib turgan tugma savatga qo‘shadi', async ({ page }) => {
  await openProduct(page, await stockedVariant());
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight / 2, behavior: 'instant' }));
  await page.getByRole('button', { name: 'Savatga qo‘shish' }).last().click();
  await expect(page.getByRole('dialog').getByText('Jami')).toBeVisible();
});

test('qotib turgan tugma sahifa boshiga birdan qaytilganda yopiladi', async ({ page }) => {
  await openProduct(page, await stockedVariant());
  const bar = page.getByRole('main').getByRole('button', { name: 'Savatga qo‘shish' }).last().locator('xpath=ancestor::div[contains(@class, "fixed")]');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(bar).toHaveCSS('opacity', '0');
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await expect(bar).toHaveCSS('opacity', '1');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(bar).toHaveCSS('opacity', '0');
});

test.describe('panel telefonda', () => {
  test.use({ storageState: ADMIN_STATE });
  test('menyu ochiladi, sahifalar toshmaydi', async ({ page }) => {
    test.setTimeout(300_000);
    for (const path of ['/admin', '/admin/orders', '/admin/products', '/admin/categories', '/admin/reports', '/admin/settings']) {
      await page.goto(path);
      await noOverflow(page);
    }
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Bo‘limlar' }).click();
    await page.getByRole('link', { name: 'Bannerlar' }).last().click();
    await expect(page).toHaveURL(/\/admin\/banners/);
  });
});
