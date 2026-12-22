import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { db, type Tx } from './db';
import { env } from './env';
import { hashPassword, verifyPassword } from './password';

const KEY = 'envAdminRetired';
const digest = (value: string) => createHash('sha256').update(value.normalize('NFKC')).digest();

/**
 * .env / Vercel'dagi ADMIN_EMAIL va ADMIN_PASSWORD ga mosmi (vaqt bo'yicha farqi bilinmaydi).
 * Admin login yoki parolini panelda almashtirgan bo'lsa, o'sha paytdagi ADMIN_PASSWORD endi ishlamaydi.
 * Parol unutilsa: Vercel'da ADMIN_PASSWORD ga YANGI qiymat yozilsa, u yana ishlaydi (tiklash yo'li).
 */
export async function isEnvAdmin(email: string | undefined, password: string) {
  if (!env.admin || email !== env.admin.email || !timingSafeEqual(digest(password), digest(env.admin.password))) return false;
  const row = await db.siteSettings.findUnique({ where: { key: KEY } });
  const hash = (row?.value as { hash?: string } | undefined)?.hash;
  return !hash || !(await verifyPassword(password, hash));
}

/** `email` egasi muhitdagi admin bo'lsa, hozirgi ADMIN_PASSWORD bekor qilinadi. */
export async function retireEnvAdmin(email: string | null, client: Tx | typeof db = db) {
  if (!env.admin || email !== env.admin.email) return;
  const value = { hash: await hashPassword(env.admin.password) };
  await client.siteSettings.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
}
