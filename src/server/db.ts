import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';

// BigInt faqat pul uchun ishlatiladi va Number chegarasidan ancha kichik: JSON'da oddiy son bo'ladi.
(BigInt.prototype as unknown as { toJSON: () => number }).toJSON = function (this: bigint) {
  return Number(this);
};

const create = () =>
  new PrismaClient({
    adapter: new PrismaPg({
      // Ilova uchun pooler, migratsiyalar uchun prisma.config.ts dagi bevosita ulanish.
      connectionString: process.env.DATABASE_URL_POOLED?.trim() || process.env.DATABASE_URL || '',
      max: 4,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    }),
  });

const shared = globalThis as unknown as { prisma?: ReturnType<typeof create> };

/** Ishlab chiqishda qayta yuklanishlar yangi ulanish ochmasligi uchun global saqlanadi. */
export const db = shared.prisma ?? create();
if (process.env.NODE_ENV !== 'production') shared.prisma = db;

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
