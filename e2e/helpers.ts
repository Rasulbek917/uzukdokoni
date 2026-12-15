import { expect, type Page } from '@playwright/test';
import { db } from './db';

/** Yetarli zaxirasi bor, o'lchamli variant: namuna ma'lumotlar o'zgarsa ham test ishlaydi. */
export async function stockedVariant() {
  return db.productVariant.findFirstOrThrow({
    where: { active: true, sizeId: { not: null }, product: { status: 'ACTIVE' }, inventory: { quantity: { gte: 5 } } },
    orderBy: { price: 'asc' },
    include: { product: true, size: true, metal: true, purity: true, inventory: true },
  });
}
type Variant = Awaited<ReturnType<typeof stockedVariant>>;
export const text = (value: unknown) => (value as { uz: string }).uz;
export const sizeLabel = (variant: Variant) => String(variant.size!.value / 10).replace('.', ',');

export async function openProduct(page: Page, variant: Variant) {
  await page.goto(`/product/${variant.product.slug}?metal=${variant.metal.code}`);
  await page.waitForLoadState('networkidle');
  const main = page.getByRole('main');
  const purity = main.getByRole('radio', { name: new RegExp(`^${variant.purity.value}`) });
  if (await purity.count()) await purity.first().click();
  await main.getByRole('radio', { name: sizeLabel(variant), exact: true }).first().click();
}

export async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), page.url()).toBeLessThanOrEqual(0);
}

export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !/favicon|Failed to load resource/.test(message.text())) errors.push(message.text());
  });
  return errors;
}
