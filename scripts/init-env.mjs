// .env.example dan .env yaratadi va maxfiy kalitlarni tasodifiy qiymat bilan to'ldiradi.
// .env allaqachon bo'lsa, faqat yetishmayotgan qatorlarni qo'shadi, borlariga tegmaydi.
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const secret = () => randomBytes(32).toString('base64');
const template = readFileSync('.env.example', 'utf8').replace(/^(AUTH_SECRET|PII_KEY)=$/gm, (_, name) => `${name}=${secret()}`);

if (existsSync('.env')) {
  const names = (text) => [...text.matchAll(/^([A-Z0-9_]+)=/gm)].map((m) => m[1]);
  const now = readFileSync('.env', 'utf8');
  const have = new Set(names(now));
  const lines = template.split(/\r?\n/).filter((line) => /^[A-Z0-9_]+=/.test(line) && !have.has(line.split('=')[0]));
  if (lines.length) appendFileSync('.env', `${now.endsWith('\n') ? '' : '\n'}\n${lines.join('\n')}\n`);
  console.log(lines.length ? `.env ga qo‘shildi: ${names(lines.join('\n')).join(', ')}` : '.env to‘liq, o‘zgartirilmadi.');
} else {
  writeFileSync('.env', template.replace('royal_local', randomBytes(12).toString('hex')));
  console.log('.env yaratildi.');
}
