import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { ApiError } from '@/lib/api-error';
import { maskIdentity, type IdentityData } from '@/lib/identity';
import { db } from './db';

const key = () => {
  const text = process.env.PII_KEY?.trim() ?? '';
  // 32 bayt: base64 (`npm run env:init`) yoki 64 belgili hex (`openssl rand -hex 32`)
  const value = Buffer.from(text, /^[\da-f]{64}$/i.test(text) ? 'hex' : 'base64');
  return value.length === 32 ? value : null;
};
/** Kalit bo'lmasa pasport ma'lumoti umuman so'ralmaydi: shifrlanmagan holda saqlanmaydi. */
export const identityAvailable = () => key() !== null;

/** Egasining id'si shifrga bog'lanadi (AAD): yozuvni boshqa hisobga ko'chirib o'qib bo'lmaydi. */
export function sealIdentity(userId: string, data: IdentityData): string {
  const secret = key();
  if (!secret) throw new ApiError('identityOff', 503);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secret, iv).setAAD(Buffer.from(userId));
  const text = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), text.toString('base64')].join('.');
}
export function openIdentity(userId: string, sealed: string): IdentityData | null {
  const secret = key();
  const [version, iv, tag, text] = sealed.split('.');
  if (!secret || version !== 'v1' || !iv || !tag || !text) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', secret, Buffer.from(iv, 'base64')).setAAD(Buffer.from(userId));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(text, 'base64')), decipher.final()]).toString('utf8')) as IdentityData;
  } catch {
    return null;
  }
}

export async function saveIdentity(userId: string, data: IdentityData) {
  const row = { data: sealIdentity(userId, data), consentAt: new Date() };
  await db.identity.upsert({ where: { userId }, update: row, create: { userId, ...row } });
}
/** `locked` — yozuv bor, lekin joriy kalit bilan ochilmaydi. */
export async function readIdentity(userId: string): Promise<{ data: IdentityData; masked: IdentityData; updatedAt: Date } | 'locked' | null> {
  const row = await db.identity.findUnique({ where: { userId } });
  if (!row) return null;
  const data = openIdentity(userId, row.data);
  return data ? { data, masked: maskIdentity(data), updatedAt: row.updatedAt } : 'locked';
}
