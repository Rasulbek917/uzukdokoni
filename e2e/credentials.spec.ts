import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { hashPassword } from '../src/server/password';
import { db } from './db';

const secret = () => randomBytes(12).toString('base64url');
const PHONE = '+998901112266';
const drop = (...emails: string[]) => db.user.deleteMany({ where: { email: { in: emails } } });
// Har bir test faqat o'z hisoblariga tegadi: parallel ishlay oladi
test.describe.configure({ mode: 'parallel' });
test.setTimeout(180_000);

/** Manzil yo'li (so'rov qismisiz): /login?next=/admin /admin deb hisoblanmasin. */
const at = (page: Page, path: RegExp) => expect(page).toHaveURL((url) => path.test(url.pathname), { timeout: 60_000 });

async function login(page: Page, name: string, password: string, next = '/account') {
  await page.goto(`/login?next=${next}`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Login va parol bilan kirish' }).click();
  await page.getByLabel('Email yoki telefon').fill(name);
  await page.getByLabel('Parol').fill(password);
  await page.getByLabel('Parol').press('Enter');
}

test('mijoz: birinchi parolni o‘rnatadi, telefon va yangi login bilan kiradi', async ({ page, browser }) => {
  await db.user.deleteMany({ where: { OR: [{ phone: PHONE }, { email: 'mijoz-yangi@e2e.test' }] } });
  await page.goto('/login?next=/account/profile');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'SMS kod bilan kirish' }).click();
  await page.getByLabel('Telefon', { exact: false }).last().fill(PHONE.slice(4));
  await page.getByRole('button', { name: 'Kodni olish' }).click();
  await page.getByLabel('SMS dagi 6 xonali kod').fill((await page.getByTestId('dev-code').innerText()).match(/\d{6}/)![0]);
  await at(page, /^\/welcome/);
  await page.goto('/account/profile');
  await page.waitForLoadState('networkidle');
  await expect(page.getByLabel('Hozirgi parol')).toHaveCount(0);
  const password = secret();
  await page.getByLabel('Parol o‘rnatish').fill('qisqa');
  await page.getByLabel('Parolni takrorlang').fill('boshqa');
  await page.getByLabel('Parolni takrorlang').press('Enter');
  await expect(page.getByText('Parol kamida 8 belgidan iborat bo‘lsin')).toBeVisible();
  await expect(page.getByText('Parollar bir xil emas')).toBeVisible();
  await page.getByLabel('Login (email)').fill('mijoz-yangi@e2e.test');
  await page.getByLabel('Parol o‘rnatish').fill(password);
  await page.getByLabel('Parolni takrorlang').fill(password);
  await page.getByLabel('Parolni takrorlang').press('Enter');
  await expect(page.getByText('Parol almashtirildi')).toBeVisible();
  await page.reload();
  await at(page, /^\/account\/profile/);
  await expect(page.getByLabel('Hozirgi parol')).toBeVisible();
  for (const name of ['901112266', 'mijoz-yangi@e2e.test']) {
    const context = await browser.newContext();
    const other = await context.newPage();
    await login(other, name, password);
    await at(other, /^\/(welcome|account)/);
    expect((await (await context.request.get('/api/me')).json()).user.staff).toBeFalsy();
    await other.goto('/admin');
    await at(other, /^\/(login|account|welcome|$)/);
    await context.close();
  }
  await drop('mijoz-yangi@e2e.test');
});

test('admin: sozlamalarda login va parol almashadi, eski parol va eski seans yopiladi', async ({ page, browser }) => {
  const [old, fresh] = [secret(), secret()];
  const mine = ['boshliq-login@e2e.test', 'boshliq-yangi@e2e.test', 'mijoz-login@e2e.test'];
  await drop(...mine);
  await db.user.create({ data: { email: 'boshliq-login@e2e.test', name: 'Sinov login', role: 'ADMIN', onboardedAt: new Date(), passwordHash: await hashPassword(old) } });
  await db.user.create({ data: { email: 'mijoz-login@e2e.test' } });
  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await login(other, 'boshliq-login@e2e.test', old, '/admin');
  await at(other, /^\/admin$/);
  await login(page, 'boshliq-login@e2e.test', old, '/admin');
  await at(page, /^\/admin$/);

  await page.goto('/admin/settings');
  await page.waitForLoadState('networkidle');
  await page.getByRole('link', { name: 'Login va parol', exact: true }).click();
  const fill = async (email: string, current: string) => {
    await page.getByLabel('Login (email)').fill(email);
    await page.getByLabel('Hozirgi parol').fill(current);
    await page.getByLabel('Yangi parol').fill(fresh);
    await page.getByLabel('Parolni takrorlang').fill(fresh);
    await page.getByRole('button', { name: 'Saqlash' }).click();
  };
  await fill('boshliq-yangi@e2e.test', 'notogri');
  await expect(page.getByText('Hozirgi parol noto‘g‘ri')).toBeVisible();
  await fill('mijoz-login@e2e.test', old);
  await expect(page.getByText('Bu login band')).toBeVisible();
  await fill('boshliq-yangi@e2e.test', old);
  await expect(page.getByText('Parol almashtirildi')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Login (email)')).toHaveValue('boshliq-yangi@e2e.test');

  await other.goto('/admin/settings');
  await at(other, /^\/login/);
  await login(other, 'boshliq-yangi@e2e.test', old, '/admin');
  await expect(other.getByText('Login yoki parol noto‘g‘ri')).toBeVisible();
  await login(other, 'boshliq-yangi@e2e.test', fresh, '/admin');
  await at(other, /^\/admin$/);
  await otherContext.close();
  await drop(...mine);
});

test('menejer ham o‘z parolini almashtira oladi, boshqa sozlamalar yopiq', async ({ page }) => {
  const old = secret();
  await drop('menejer-login@e2e.test');
  await db.user.create({ data: { email: 'menejer-login@e2e.test', name: 'Sinov menejer', role: 'MANAGER', onboardedAt: new Date(), passwordHash: await hashPassword(old) } });
  await login(page, 'menejer-login@e2e.test', old, '/admin');
  await at(page, /^\/admin$/);
  await page.goto('/admin/settings?tab=login');
  await expect(page.getByLabel('Hozirgi parol')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Yetkazish', exact: true })).toHaveCount(0);
  await page.goto('/admin/settings?tab=contact');
  await at(page, /^\/admin\/orders/);
  await drop('menejer-login@e2e.test');
});
