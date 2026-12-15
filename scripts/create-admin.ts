/*
 * Xodim yaratadi yoki uning roli va parolini yangilaydi:
 *   npm run admin:create -- --email=siz@example.com --name="Ism" [--phone=901234567] [--role=SUPER_ADMIN|ADMIN|MANAGER]
 * Telefon berilsa, xodim shu raqamli Telegram hisobi bilan ham kiradi.
 * Parol terminalda so'raladi yoki ADMIN_PASSWORD o'zgaruvchisidan olinadi (buyruq tarixida qolmasligi uchun argument emas).
 */
import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { z } from 'zod';
import { PrismaClient } from '../src/generated/prisma/client';
import { normalizePhone } from '../src/lib/phone';
import { hashPassword } from '../src/server/password';

if (existsSync('.env')) process.loadEnvFile('.env');

const { values } = parseArgs({ options: { email: { type: 'string' }, name: { type: 'string' }, phone: { type: 'string' }, role: { type: 'string', default: 'SUPER_ADMIN' } } });
const input = z
  .object({ email: z.email().transform((v) => v.toLowerCase()), name: z.string().min(2), phone: z.string().optional().transform((v) => (v ? normalizePhone(v) : undefined)).refine((v) => v !== null, 'telefon'), role: z.enum(['SUPER_ADMIN', 'ADMIN', 'MANAGER']) })
  .safeParse(values);
if (!input.success) {
  console.error('Namuna: npm run admin:create -- --email=siz@example.com --name="Ism" --phone=901234567 --role=SUPER_ADMIN');
  process.exit(1);
}

let password = process.env.ADMIN_PASSWORD ?? '';
if (!password) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  password = await prompt.question('Parol (kamida 10 belgi): ');
  prompt.close();
}
if (password.length < 10) {
  console.error('Parol kamida 10 belgidan iborat bo‘lsin.');
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? '' }) });
const { email, ...data } = input.data;
const passwordHash = await hashPassword(password);
const owner = data.phone ? await db.user.findUnique({ where: { phone: data.phone } }) : null;
if (owner && owner.email !== email) {
  console.error(`Bu telefon boshqa hisobda turibdi (${owner.email ?? owner.name ?? owner.id}).`);
  process.exit(1);
}
const fields = { name: data.name, role: data.role, passwordHash, ...(data.phone && { phone: data.phone }) };
await db.user.upsert({ where: { email }, update: { ...fields, active: true }, create: { email, ...fields } });
console.log(`${email}: ${data.role}. Kirish: saytdagi umumiy kirish oynasi, /login`);
await db.$disconnect();
