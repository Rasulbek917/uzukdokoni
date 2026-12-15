import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { db } from './db';
import { ADMIN_STATE, MANAGER_STATE } from './global-setup';
import { stockedVariant } from './helpers';

const origin = { Origin: process.env.BASE_URL ?? 'http://localhost:3000' };

test.describe('Himoya', () => {
  test('kirmagan odam panel va API’ga kira olmaydi', async ({ page, request }) => {
    for (const path of ['/admin', '/admin/products', '/admin/staff', '/admin/settings']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login\?next=/);
    }
    const calls = [['post', '/api/admin/categories'], ['post', '/api/admin/products'], ['put', '/api/admin/settings/contact'], ['post', '/api/admin/upload'], ['get', '/api/admin/orders/export']] as const;
    for (const [method, url] of calls) expect((await request[method](url, { headers: origin })).status(), url).toBe(401);
  });

  test('menejer faqat buyurtmalarni boshqaradi', async ({ browser }) => {
    const context = await browser.newContext({ storageState: MANAGER_STATE });
    const page = await context.newPage();
    await page.goto('/admin/orders');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Buyurtmalar');
    await page.goto('/admin/products');
    await expect(page).not.toHaveURL(/\/admin\/products/);
    expect((await context.request.post('/api/admin/categories', { data: {}, headers: origin })).status()).toBe(403);
    expect((await context.request.post('/api/admin/staff', { data: {}, headers: origin })).status()).toBe(403);
    await context.close();
  });
});

test.describe('Boshqaruv', () => {
  test.use({ storageState: ADMIN_STATE });

  test('yangi kategoriya saytda paydo bo‘ladi, keyin o‘chiriladi', async ({ page }) => {
    test.setTimeout(240_000);
    await db.category.deleteMany({ where: { slug: 'sinov-kategoriya' } });
    await page.goto('/admin/categories');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Kategoriya qo‘shish' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/^Nomi/).fill('Sinov kategoriya');
    await dialog.getByLabel('Havola nomi').fill('sinov-kategoriya');
    await dialog.getByRole('button', { name: 'Saqlash' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Sinov kategoriya').first()).toBeVisible();
    await page.goto('/');
    await expect(page.locator('a[href*="category=sinov-kategoriya"]').first()).toBeAttached();
    await page.goto('/admin/categories');
    await page.waitForLoadState('networkidle');
    await page.getByRole('listitem').filter({ hasText: 'Sinov kategoriya' }).getByRole('button', { name: 'Tahrirlash' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'O‘chirish', exact: true }).click();
    await page.getByRole('button', { name: 'Ha, o‘chirish' }).click();
    await expect.poll(() => db.category.count({ where: { slug: 'sinov-kategoriya' } })).toBe(0);
  });

  test('mahsulot: yaratish, sotuvga chiqarish, chegirma, qoldiq, o‘chirish', async ({ page }) => {
    test.setTimeout(400_000);
    await db.product.deleteMany({ where: { slug: 'sinov-uzuk' } });
    await page.goto('/admin/products/new');
    await page.waitForLoadState('networkidle');
    await page.getByLabel('Nomi', { exact: true }).fill('Sinov uzuk');
    await expect(page.getByLabel('Havola nomi')).toHaveValue('sinov-uzuk');
    await page.getByLabel('Artikul (SKU)').fill('RL-TEST1');
    await page.getByLabel('Holati').selectOption('ACTIVE');
    await page.locator('input[type=file]').first().setInputFiles('public/media/editorial/celeste.webp');
    await expect(page.getByRole('button', { name: 'Oldinga' })).toHaveCount(1);
    await page.getByRole('group', { name: 'Metall' }).getByRole('button').first().click();
    await page.getByRole('group', { name: 'Proba' }).getByRole('button', { name: /585/ }).click();
    await page.getByRole('group', { name: 'O‘lcham' }).getByRole('button', { name: '17', exact: true }).click();
    await page.getByLabel('Vazni, g', { exact: true }).fill('3,2');
    await page.getByLabel('Narxi, so‘m', { exact: true }).fill('5000000');
    await page.getByLabel('Soni').first().fill('4');
    await page.getByRole('button', { name: 'Qo‘shish', exact: true }).click();
    await page.getByRole('button', { name: 'Saqlash', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/products\/(?!new)/);
    const product = await db.product.findUniqueOrThrow({ where: { slug: 'sinov-uzuk' }, include: { variants: { include: { inventory: true } }, images: true } });
    expect(product.status).toBe('ACTIVE');
    expect(product.variants).toHaveLength(1);
    expect(product.variants[0]).toMatchObject({ weightMg: 3200, price: 5_000_000n, inventory: { quantity: 4 } });
    expect((await page.request.get(product.images[0]!.url)).ok()).toBe(true);

    await page.goto('/product/sinov-uzuk');
    await expect(page.getByRole('heading', { level: 1, name: 'Sinov uzuk' })).toBeVisible();

    await page.goto(`/admin/products/${product.id}`);
    await page.waitForLoadState('networkidle');
    await page.getByLabel('Barcha variantga chegirma, %').fill('20');
    await page.getByLabel('Barcha variantga chegirma, %').locator('xpath=../../button').click();
    await page.getByRole('button', { name: 'Saqlash', exact: true }).click();
    await expect.poll(async () => (await db.product.findUniqueOrThrow({ where: { id: product.id } })).discountPct).toBe(20);
    await page.goto('/product/sinov-uzuk');
    await expect(page.getByText(/4\s000\s000/).first()).toBeVisible();

    await page.goto('/admin/stock?q=sinov');
    await page.waitForLoadState('networkidle');
    const stock = page.getByLabel('Omborda').first();
    await stock.fill('0');
    await stock.press('Enter');
    await expect.poll(async () => (await db.inventory.findUniqueOrThrow({ where: { variantId: product.variants[0]!.id } })).quantity).toBe(0);

    await page.goto(`/admin/products/${product.id}`);
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'O‘chirish', exact: true }).last().click();
    await page.getByRole('button', { name: 'Ha, o‘chirish' }).click();
    await expect.poll(() => db.product.count({ where: { id: product.id } })).toBe(0);
    expect((await page.request.get('/product/sinov-uzuk')).status()).toBe(404);
  });

  test('buyurtma holati: tasdiqlash, naqd to‘lov, bekor qilish va zaxira', async ({ page }) => {
    const variant = await stockedVariant();
    const place = async (payment: string) => {
      const customer = { name: 'Admin Sinov', phone: '901113300', delivery: 'COURIER', storeId: '', region: 'tashkent-city', district: 'Yunusobod', street: 'Amir Temur 1', landmark: '', comment: '', payment };
      const response = await page.request.post('/api/orders', { data: { items: [{ variantId: variant.id, quantity: 1 }], coupon: null, locale: 'uz', idempotencyKey: crypto.randomUUID(), customer }, headers: origin });
      expect(response.ok(), await response.text()).toBe(true);
      const { number } = (await response.json()) as { number: string };
      return db.order.findUniqueOrThrow({ where: { number } });
    };
    const read = (id: string) => db.order.findUniqueOrThrow({ where: { id } });

    const cash = await place('CASH');
    await page.goto(`/admin/orders/${cash.id}`);
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Tasdiqlangan' }).click();
    await expect.poll(async () => (await read(cash.id)).status).toBe('CONFIRMED');
    await page.getByRole('button', { name: 'Naqd pul olindi' }).click();
    await page.getByRole('button', { name: 'Ha, olindi' }).click();
    await expect.poll(async () => (await read(cash.id)).paymentStatus).toBe('PAID');

    const online = await place('CLICK');
    // Onlayn to'lovni xodim qo'lda «to'langan» qila olmaydi
    const forged = await page.request.patch(`/api/admin/orders/${online.id}`, { data: { action: 'cashPaid' }, headers: origin });
    expect(forged.ok()).toBe(false);
    expect((await read(online.id)).paymentStatus).toBe('PENDING');
    const before = (await db.inventory.findUniqueOrThrow({ where: { variantId: variant.id } })).quantity;
    await page.goto(`/admin/orders/${online.id}`);
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Bekor qilish' }).click();
    await page.getByRole('button', { name: 'Ha, bekor qilish' }).click();
    await expect.poll(async () => (await db.inventory.findUniqueOrThrow({ where: { variantId: variant.id } })).quantity).toBe(before + 1);
  });

  test('statistika faqat to‘langan sotuvni sanaydi', async ({ page }) => {
    const variant = await stockedVariant();
    const order = (number: string, paymentStatus: 'PAID' | 'PENDING') => db.order.create({
      data: { number, accessToken: crypto.randomUUID(), customerName: 'Admin Sinov', phone: '+998901113300', deliveryMethod: 'PICKUP', paymentMethod: 'CASH', paymentStatus, subtotal: 777_000n, total: 777_000n, items: { create: { variantId: variant.id, name: { uz: 'Sinov', ru: 'Sinov', en: 'Sinov' }, details: {}, sku: 'SINOV', price: 777_000n, quantity: 1 } } },
    });
    const read = async () => {
      await page.goto('/admin?days=7');
      const row = page.locator('dl div', { has: page.getByText('Bugun', { exact: true }) }).locator('dd');
      return Number((await row.innerText()).replace(/\D/g, ''));
    };
    await db.order.deleteMany({ where: { number: { startsWith: 'SINOV-' } } });
    const before = await read();
    await order('SINOV-1', 'PENDING');
    expect(await read()).toBe(before);
    await order('SINOV-2', 'PAID');
    expect(await read()).toBe(before + 777_000);
    for (const days of [7, 30, 90, 365]) expect((await page.goto(`/admin/reports?days=${days}`))!.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Statistika');
    await expect(page.getByRole('heading', { name: 'Buyurtma qachon tushadi' })).toBeVisible();
    await db.order.deleteMany({ where: { number: { startsWith: 'SINOV-' } } });
  });

  test('Excel hisobot va sozlamalar', async ({ page }) => {
    const file = await page.request.get('/api/admin/orders/export');
    expect(file.ok()).toBe(true);
    expect((await file.body()).subarray(0, 2).toString()).toBe('PK');
    await page.goto('/admin/settings');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Saqlash', exact: true }).first().click();
    await expect(page.getByText('Saqlandi').first()).toBeVisible();
  });

  test('oltin narxi konstruktor narxini o‘zgartiradi', async ({ page }) => {
    test.setTimeout(240_000);
    const read = () => db.goldPurity.findUniqueOrThrow({ where: { value: 585 } });
    const old = await read();
    const estimate = async () => {
      await page.goto('/custom-ring');
      const price = page.getByTestId('ring-price').first();
      await expect(price).toHaveText(/\d/);
      return Number((await price.innerText()).replace(/\D/g, ''));
    };
    const before = await estimate();
    const change = async (price: bigint) => {
      const response = await page.request.get('/admin/purities');
      expect(response.ok()).toBe(true);
      await page.goto('/admin/purities');
      await page.waitForLoadState('networkidle');
      await page.getByRole('listitem').filter({ hasText: '585' }).getByRole('button', { name: 'Tahrirlash' }).click();
      await page.getByRole('dialog').getByLabel(/narxi/i).first().fill(String(price));
      await page.getByRole('dialog').getByRole('button', { name: 'Saqlash' }).click();
      await expect.poll(async () => (await read()).pricePerGram).toBe(price);
    };
    try {
      await change(old.pricePerGram + 500_000n);
      expect(await estimate()).toBeGreaterThan(before);
    } finally {
      await change(old.pricePerGram);
    }
    expect(await estimate()).toBe(before);
  });

  test('yuklashda fayl turi ichidagi ma’lumotdan tekshiriladi', async ({ page }) => {
    const send = (buffer: Buffer) => page.request.post('/api/admin/upload', { headers: origin, multipart: { kind: 'image', file: { name: 'rasm.png', mimeType: 'image/png', buffer } } });
    expect((await send(Buffer.from('<script>alert(1)</script>'))).ok()).toBe(false);
    expect((await send(readFileSync('public/media/editorial/celeste.webp'))).ok()).toBe(true);
  });

  test('boshqa saytdan yuborilgan so‘rov rad etiladi', async ({ page }) => {
    const response = await page.request.post('/api/admin/categories', { data: {}, headers: { Origin: 'https://begona.example' } });
    expect(response.status()).toBe(403);
  });
});
