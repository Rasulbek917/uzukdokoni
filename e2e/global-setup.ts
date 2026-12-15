import { randomBytes } from 'node:crypto';
import { request, type FullConfig } from '@playwright/test';
import { hashPassword } from '../src/server/password';
import { db } from './db';

export const ADMIN_STATE = 'e2e/.auth/admin.json';
export const MANAGER_STATE = 'e2e/.auth/manager.json';

/** Har ishga tushishda parol yangidan tasodifiy yaratiladi va hech qayerga yozilmaydi. */
export default async function setup(config: FullConfig) {
  const baseURL = config.projects[0]!.use.baseURL!;
  await db.rateLimit.deleteMany();
  for (const [role, path] of [['SUPER_ADMIN', ADMIN_STATE], ['MANAGER', MANAGER_STATE]] as const) {
    const email = `${role === 'MANAGER' ? 'menejer' : 'admin'}@e2e.test`;
    const password = randomBytes(18).toString('base64url');
    const data = { name: `Sinov ${role === 'MANAGER' ? 'menejeri' : 'admini'}`, role, active: true, passwordHash: await hashPassword(password) };
    await db.user.upsert({ where: { email }, update: data, create: { email, ...data } });
    const context = await request.newContext({ baseURL });
    const { csrfToken } = (await (await context.get('/api/auth/csrf', { timeout: 120_000 })).json()) as { csrfToken: string };
    await context.post('/api/auth/callback/staff', { form: { csrfToken, login: email, password }, headers: { 'X-Auth-Return-Redirect': '1' } });
    const { user } = (await (await context.get('/api/me')).json()) as { user: { staff: boolean } | null };
    if (!user?.staff) throw new Error(`${email} kira olmadi`);
    await context.storageState({ path });
    await context.dispose();
  }
  await db.$disconnect();
}
