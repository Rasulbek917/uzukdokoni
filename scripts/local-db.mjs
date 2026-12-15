// Docker yoki o'rnatilgan PostgreSQL bo'lmagan kompyuter uchun bazani oddiy jarayon sifatida ishga tushiradi.
// Faqat ishlab chiqish uchun. Ma'lumotlar .local/postgres ichida saqlanadi.
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

const root = fileURLToPath(new URL('..', import.meta.url));
const envFile = path.join(root, '.env');
if (!existsSync(envFile)) {
  console.error('.env topilmadi. Avval: npm run env:init');
  process.exit(1);
}
process.loadEnvFile(envFile);

const db = new URL(process.env.DATABASE_URL);
if (!['127.0.0.1', 'localhost'].includes(db.hostname)) {
  console.error('DATABASE_URL mahalliy bazaga qaramayapti, db:local kerak emas.');
  process.exit(1);
}
const databaseDir = path.join(root, '.local', 'postgres');
mkdirSync(path.dirname(databaseDir), { recursive: true });
const pg = new EmbeddedPostgres({
  databaseDir,
  user: decodeURIComponent(db.username),
  password: decodeURIComponent(db.password),
  port: Number(db.port || 5432),
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C', '--auth=scram-sha-256'],
  postgresFlags: ['-c', 'listen_addresses=127.0.0.1'],
  onLog: () => {},
});
if (!existsSync(path.join(databaseDir, 'PG_VERSION'))) await pg.initialise();
await pg.start();
const client = pg.getPgClient();
await client.connect();
const name = db.pathname.slice(1);
const found = await client.query('select 1 from pg_database where datname = $1', [name]);
await client.end();
if (found.rowCount === 0) await pg.createDatabase(name);
console.log(`PostgreSQL tayyor: 127.0.0.1:${db.port}/${name}. To‘xtatish uchun Ctrl+C.`);

let stopping = false;
const stop = async () => {
  if (stopping) return;
  stopping = true;
  await pg.stop().catch(() => {});
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
