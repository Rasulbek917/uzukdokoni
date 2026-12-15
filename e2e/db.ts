import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

process.loadEnvFile('.env');
const url = new URL(process.env.DATABASE_URL ?? '');
// Testlar buyurtma va xodim yaratadi: haqiqiy bazaga hech qachon ulanmasin
if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new Error('E2E testlar faqat mahalliy bazada ishlaydi');

export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
