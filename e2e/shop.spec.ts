import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { hashPassword } from '../src/server/password';
import { db } from './db';
import { ADMIN_STATE, MANAGER_STATE } from './global-setup';
import { collectErrors, openProduct, stockedVariant, text } from './helpers';

test.describe('Vitrina', () => {
  test('barcha ichki havolalar ochiladi', async ({ page, request }) => {
    test.setTimeout(900_000);
    const seen = new Set<string>();
    for (const start of ['/', '/catalog', '/ru', '/en/catalog']) {
      await page.goto(start);
      for (const href of await page.locator('a[href^="/"]').evaluateAll((links) => links.map((a) => a.getAttribute('href')!.split('#')[0]!))) seen.add(href || '/');
    }
    const broken: string[] = [];
    for (const href of seen) {
      const response = await request.get(href, { timeout: 120_000 });
      if (!response.ok()) broken.push(`${response.status()} ${href}`);
    }
    expect(seen.size).toBeGreaterThan(40);
    expect(broken).toEqual([]);
  });

  test('qidiruv: natija, klaviatura va topilmagan holat', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Qidirish' }).first().click();
    const input = page.getByRole('combobox', { name: 'Taqinchoq nomi, artikul yoki turi' });
    await input.fill('qqqzzz');
    await expect(page.getByText('«qqqzzz» bo‘yicha hech narsa topilmadi')).toBeVisible();
    await input.fill('Aurelia');
    await expect(page.getByRole('option').filter({ hasText: 'RL-AU' }).first()).toBeVisible();
    await input.press('ArrowUp');
    await input.press('Enter');
    await expect(page).toHaveURL(/\/product\//);
  });

  test('filtr va saralash manzilda qoladi, tozalanadi', async ({ page }) => {
    await page.goto('/catalog');
    await page.waitForLoadState('networkidle');
    const cards = page.getByTestId('catalog-grid').locator('> li');
    await expect(cards).toHaveCount(12);
    await page.getByRole('link', { name: 'Yana ko‘rsatish' }).click();
    await expect(cards).toHaveCount(24);
    await page.getByRole('main').getByText('Chegirmada', { exact: true }).first().click();
    await expect(page).toHaveURL(/sale=1/);
    const sale = await db.product.count({ where: { status: 'ACTIVE', discountPct: { gt: 0 } } });
    await expect(page.getByText(`${sale} ta taqinchoq`, { exact: true }).first()).toBeVisible();
    await page.getByRole('combobox', { name: 'Saralash' }).first().selectOption('priceAsc');
    await expect(page).toHaveURL(/sort=priceAsc/);
    await page.reload();
    await expect(page.getByText(`${sale} ta taqinchoq`, { exact: true }).first()).toBeVisible();
    const expected = await db.product.findMany({ where: { status: 'ACTIVE', discountPct: { gt: 0 } }, orderBy: [{ minPrice: 'asc' }], take: 1 });
    await expect(cards.first()).toContainText(text(expected[0]!.name));
    await page.getByRole('button', { name: 'Filtrlarni tozalash' }).first().click();
    await expect(page).not.toHaveURL(/sale=1/);
  });

  test('til almashadi va tanlangan sahifada qoladi', async ({ page }) => {
    await page.goto('/catalog');
    await page.waitForLoadState('networkidle');
    await page.getByRole('group', { name: 'Til' }).getByRole('button', { name: 'ru', exact: true }).first().click();
    await expect(page).toHaveURL(/\/ru\/catalog/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Украшения');
  });

  test('sevimlilar sahifa yangilansa ham saqlanadi', async ({ page }) => {
    await page.goto('/catalog');
    await page.waitForLoadState('networkidle');
    await page.getByTestId('catalog-grid').getByRole('button', { name: 'Sevimlilarga qo‘shish' }).first().click();
    await page.goto('/wishlist');
    const remove = page.getByRole('main').getByRole('button', { name: 'Sevimlilardan olib tashlash' });
    await expect(remove).toHaveCount(1);
    await page.reload();
    await remove.click();
    await expect(page.getByText('Sevimlilar ro‘yxati bo‘sh')).toBeVisible();
  });

  test('tez ko‘rish oynasi ochiladi va Esc bilan yopiladi', async ({ page }) => {
    await page.goto('/catalog');
    await page.waitForLoadState('networkidle');
    const card = page.getByTestId('catalog-grid').locator('> li').first();
    await card.hover();
    await card.getByRole('button', { name: 'Tez ko‘rish' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: 'Savatga qo‘shish' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('360° kadrlar faqat bosilganda yuklanadi, GLB ham ochiladi', async ({ page }) => {
    const errors = collectErrors(page);
    const product = await db.product.findFirstOrThrow({ where: { status: 'ACTIVE', frames: { some: {} }, models: { some: {} } } });
    const loaded: string[] = [];
    page.on('request', (request) => {
      if (/\/media\/(360|glb)\//.test(request.url())) loaded.push(request.url());
    });
    await page.goto(`/product/${product.slug}`);
    await page.waitForLoadState('networkidle');
    expect(loaded).toEqual([]);
    await page.getByRole('button', { name: '360° ko‘rish' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('canvas')).toBeVisible();
    await expect.poll(() => new Set(loaded.filter((url) => url.includes('/360/'))).size).toBeGreaterThanOrEqual(36);
    await dialog.getByRole('button', { name: '3D ko‘rish' }).click();
    await expect.poll(() => loaded.some((url) => url.includes('/glb/'))).toBe(true);
    await expect(dialog.locator('canvas')).toBeVisible();
    await expect(dialog.getByRole('alert')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe('Xarid', () => {
  test('variantdan buyurtmagacha: zaxira kamayadi, to‘lov belgilanmaydi', async ({ page }) => {
    const variant = await stockedVariant();
    await openProduct(page, variant);
    await expect(page.getByText(variant.sku)).toBeVisible();
    await page.getByRole('main').getByRole('button', { name: 'Savatga qo‘shish' }).first().click();
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByText(text(variant.product.name))).toBeVisible();
    await drawer.getByRole('button', { name: 'Ko‘paytirish' }).click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('royal-shop')!).state.items[0].quantity)).toBe(2);
    await drawer.getByRole('link', { name: 'Buyurtma berish' }).click();
    await expect(page).toHaveURL(/\/checkout/);
    const submit = page.getByRole('button', { name: 'Buyurtmani tasdiqlash' });
    await expect(submit).toBeEnabled();
    // Promokoddagi Enter buyurtmani yubormaydi
    const promo = page.getByRole('main').getByRole('textbox', { name: 'Promokod' });
    await promo.fill('YOQKOD');
    await promo.press('Enter');
    await expect(promo).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Ism va familiya')).toHaveAttribute('aria-invalid', 'false');
    await submit.click();
    await expect(page.getByLabel('Ism va familiya')).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel('Ism va familiya').fill('Sinov Xaridor');
    await page.getByLabel('Telefon').fill('901112233');
    await page.getByLabel('Tuman yoki shahar').fill('Chilonzor');
    await page.getByLabel('Ko‘cha, uy, xonadon').fill('Bunyodkor 1, 12');
    await submit.click();
    await expect(page.getByRole('heading', { name: 'Buyurtma qabul qilindi' })).toBeVisible();
    const order = await db.order.findFirstOrThrow({ where: { phone: '+998901112233' }, orderBy: { createdAt: 'desc' }, include: { items: true } });
    expect(order.paymentStatus).toBe('PENDING');
    expect(order.status).toBe('NEW');
    expect(order.items[0]).toMatchObject({ sku: variant.sku, quantity: 2 });
    const after = await db.inventory.findUniqueOrThrow({ where: { variantId: variant.id } });
    expect(after.quantity).toBe(variant.inventory!.quantity - 2);
  });

  test('sinov to‘lovi buyurtmani «to‘langan» qilmaydi', async ({ page }) => {
    await openProduct(page, await stockedVariant());
    await page.getByRole('main').getByRole('button', { name: 'Savatga qo‘shish' }).first().click();
    await page.getByRole('dialog').getByRole('link', { name: 'Buyurtma berish' }).click();
    await page.getByLabel('Ism va familiya').fill('Sinov Click');
    await page.getByLabel('Telefon').fill('901112244');
    await page.getByText('Do‘kondan olib ketish').click();
    await page.getByText('Click', { exact: true }).click();
    await page.getByRole('button', { name: 'To‘lovga o‘tish' }).click();
    await expect(page).toHaveURL(/\/pay\//);
    await page.getByRole('button', { name: 'Muvaffaqiyatli to‘lovni sinash' }).click();
    await expect(page.getByText('Sinov yozildi. Buyurtma to‘lanmagan holatda qoladi.')).toBeVisible();
    const order = await db.order.findFirstOrThrow({ where: { phone: '+998901112244' }, orderBy: { createdAt: 'desc' } });
    expect(order.paymentStatus).toBe('PENDING');
  });

  test('server soxta miqdor va narxni qabul qilmaydi', async ({ request }) => {
    const variant = await stockedVariant();
    const customer = { name: 'Sinov Xaridor', phone: '901112255', delivery: 'COURIER', storeId: '', region: 'tashkent-city', district: 'Chilonzor', street: 'Bunyodkor 1', landmark: '', comment: '', payment: 'CASH' };
    const send = (quantity: number, extra = {}) =>
      request.post('/api/orders', { data: { items: [{ variantId: variant.id, quantity, ...extra }], coupon: null, locale: 'uz', idempotencyKey: crypto.randomUUID(), customer }, headers: { Origin: 'http://localhost:3000' } });
    expect((await send(11)).ok()).toBe(false);
    const cheap = await send(1, { price: 1 });
    if (cheap.ok()) {
      const { number } = (await cheap.json()) as { number: string };
      const order = await db.order.findUniqueOrThrow({ where: { number } });
      expect(Number(order.total)).toBeGreaterThan(100_000);
    }
  });

  test('bir bosishda buyurtma', async ({ page }) => {
    await openProduct(page, await stockedVariant());
    await page.getByRole('button', { name: 'Bir bosishda buyurtma' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Ism').fill('Tezkor Xaridor');
    await dialog.getByLabel('Telefon').fill('901112266');
    await dialog.getByRole('button', { name: 'Buyurtma berish' }).click();
    await expect(page.getByText(/Buyurtma qabul qilindi/).first()).toBeVisible();
    expect(await db.order.count({ where: { phone: '+998901112266' } })).toBeGreaterThan(0);
  });
});

test('maxsus uzuk: narx o‘zgaradi, buyurtma barcha parametr bilan tushadi', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/custom-ring');
  await page.waitForLoadState('networkidle');
  const order = page.getByRole('button', { name: 'Buyurtma berish' }).first();
  await expect(order).toBeEnabled({ timeout: 60_000 });
  const price = page.getByTestId('ring-price').first();
  const before = await price.innerText();
  await page.getByRole('main').getByRole('radio', { name: /Oq oltin/ }).first().click();
  await page.getByRole('main').getByRole('radio', { name: /^750/ }).first().click();
  await expect(price).not.toHaveText(before);
  await order.click();
  await page.getByRole('dialog').getByRole('link', { name: 'Buyurtma berish' }).click({ timeout: 60_000 });
  await page.getByLabel('Ism va familiya').fill('Maxsus Xaridor');
  await page.getByLabel('Telefon').fill('901112277');
  await page.getByText('Do‘kondan olib ketish').click();
  await page.getByRole('button', { name: 'Buyurtmani tasdiqlash' }).click();
  await expect(page.getByRole('heading', { name: 'Buyurtma qabul qilindi' })).toBeVisible();
  const saved = await db.customRingOrder.findFirstOrThrow({ where: { order: { phone: '+998901112277' } }, orderBy: { order: { createdAt: 'desc' } }, include: { configuration: true } });
  expect(saved.configuration.config).toMatchObject({ metal: 'WHITE', purity: 750 });
  expect(saved.configuration.previewUrl).toBeTruthy();
  expect(errors).toEqual([]);
});

test('kabinet: Telegram orqali ro‘yxatdan o‘tish, pasport, panel yopiq, chiqish', async ({ page, browser }) => {
  await db.user.deleteMany({ where: { phone: '+998901112233' } });
  await page.goto('/account/profile');
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Sinov uchun telefon raqami').fill('901112233');
  await page.getByRole('button', { name: 'Raqamni ulashish' }).click();
  const code = (await page.getByTestId('dev-code').innerText()).match(/\d{6}/)![0];
  const input = page.getByLabel('Botdan kelgan 6 xonali kod');
  await input.fill(code === '123456' ? '654321' : '123456');
  await expect(page.getByText('Kod noto‘g‘ri yoki muddati o‘tgan')).toBeVisible();
  await input.fill(code);

  await expect(page).toHaveURL(/\/welcome/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ma’lumotlaringizni kiriting');
  const save = page.getByRole('button', { name: 'Saqlash va davom etish' });
  await save.click();
  await expect(page.getByText('2 ta harf va 7 ta raqam: AB 1234567')).toBeVisible();
  await page.getByLabel('Familiya, ism, sharif').fill('Sinovov Sinov Sinovich');
  await page.getByLabel('Pasport yoki ID-karta').fill('zz 0000123');
  await page.getByLabel('Tug‘ilgan sana').fill('1990-05-17');
  await page.getByLabel(/JSHSHIR/).fill('30101900000000');
  await page.getByRole('checkbox').check();
  await save.click();
  await expect(page.getByText('JSHSHIR tug‘ilgan sanaga mos kelmayapti')).toBeVisible();
  await page.getByLabel(/JSHSHIR/).fill('31705900000007');
  await save.click();

  // Profilda faqat oxirgi raqamlar, bazada faqat shifr
  await expect(page).toHaveURL(/\/account$/);
  await page.goto('/account/profile');
  await expect(page.getByText('ZZ •••• 123')).toBeVisible();
  expect(await page.content()).not.toContain('0000123');
  const row = await db.identity.findFirstOrThrow({ where: { user: { phone: '+998901112233' } } });
  expect(row.data).not.toMatch(/Sinovov|0000123/);

  // Admin to'liq raqamni ochadi va bu tarixga yoziladi, menejer faqat yopiq ko'rinishni oladi
  const url = `/admin/customers/${row.userId}`;
  const admin = await browser.newContext({ storageState: ADMIN_STATE });
  const panel = await admin.newPage();
  await panel.goto(url);
  await expect(panel.getByText('ZZ •••• 123')).toBeVisible();
  expect(await panel.content()).not.toContain('0000123');
  await panel.waitForLoadState('networkidle');
  await panel.getByRole('button', { name: 'To‘liq ko‘rish' }).click();
  await expect(panel.getByText('ZZ0000123')).toBeVisible();
  expect(await db.auditLog.count({ where: { action: 'identityView', entityId: row.userId } })).toBe(1);
  await admin.close();
  const manager = await browser.newContext({ storageState: MANAGER_STATE });
  const limited = await manager.newPage();
  await limited.goto(url);
  await expect(limited.getByText('ZZ •••• 123')).toBeVisible();
  await expect(limited.getByRole('button', { name: 'To‘liq ko‘rish' })).toHaveCount(0);
  expect((await manager.request.post(`/api${url}/identity`, { headers: { Origin: process.env.BASE_URL ?? 'http://localhost:3000' } })).status()).toBe(403);
  await manager.close();

  // Mijoz boshqaruv paneliga kira olmaydi
  expect((await page.request.get('/api/admin/orders/export')).status()).toBe(403);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/account/);
  await page.goto('/account/profile');
  await page.getByRole('button', { name: 'O‘chirish' }).click();
  await page.getByRole('button', { name: 'O‘chirish' }).click();
  await expect(page.getByLabel('Pasport yoki ID-karta')).toBeVisible();
  expect(await db.identity.count({ where: { user: { phone: '+998901112233' } } })).toBe(0);

  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Chiqish' }).first().click();
  await expect(page).not.toHaveURL(/\/account/);
  await page.goto('/account');
  await expect(page).toHaveURL(/\/login/);
});

test('SMS kod bilan kirish, pasportni keyinga qoldirish', async ({ page }) => {
  await db.user.deleteMany({ where: { phone: '+998901112244' } });
  await page.goto('/login');
  await page.getByRole('button', { name: 'SMS kod bilan kirish' }).click();
  await page.getByLabel('Telefon').fill('901112244');
  await page.getByRole('button', { name: 'Kodni olish' }).click();
  const code = (await page.getByTestId('dev-code').innerText()).match(/\d{6}/)![0];
  await page.getByLabel('SMS dagi 6 xonali kod').fill(code);
  await expect(page).toHaveURL(/\/welcome/);
  await page.getByRole('button', { name: 'Keyinroq kiritaman' }).click();
  await expect(page).toHaveURL(/\/account/);
  await page.goto('/login');
  await expect(page).toHaveURL(/\/account/);
});

test('admin ham shu oynadan kiradi: email yoki telefon va parol', async ({ page }) => {
  const password = randomBytes(18).toString('base64url');
  const data = { name: 'Sinov boshlig‘i', role: 'ADMIN' as const, active: true, phone: '+998901112255', onboardedAt: new Date(), passwordHash: await hashPassword(password) };
  await db.user.upsert({ where: { email: 'boshliq@e2e.test' }, update: data, create: { email: 'boshliq@e2e.test', ...data } });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Login va parol bilan kirish' }).click();
  await page.getByLabel('Email yoki telefon').fill('901112255');
  await page.getByLabel('Parol').fill('notogri-parol');
  await page.getByRole('main').getByRole('button', { name: 'Kirish', exact: true }).click();
  await expect(page.getByText('Login yoki parol noto‘g‘ri')).toBeVisible();
  await page.getByLabel('Parol').fill(password);
  await page.getByRole('main').getByRole('button', { name: 'Kirish', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto('/login');
  await expect(page).toHaveURL(/\/admin$/);
});
