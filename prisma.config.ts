import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  // Migratsiya pooler'siz to'g'ridan-to'g'ri ulanishni yaxshi ko'radi (Neon integratsiyasi DATABASE_URL_UNPOOLED beradi)
  datasource: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? '' },
});
