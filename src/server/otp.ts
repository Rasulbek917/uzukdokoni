import 'server-only';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { ApiError } from '@/lib/api-error';
import { db } from './db';
import { env } from './env';
import { rateLimit } from './rate-limit';

interface SmsProvider {
  send(phone: string, text: string): Promise<void>;
}

/** Eskiz.uz SMS shlyuzi: token 30 kun yashaydi, 401 bo'lsa yangilanadi. */
class Eskiz implements SmsProvider {
  private token: string | null = null;
  private async login() {
    const form = new FormData();
    form.set('email', process.env.ESKIZ_EMAIL ?? '');
    form.set('password', process.env.ESKIZ_PASSWORD ?? '');
    const response = await fetch('https://notify.eskiz.uz/api/auth/login', { method: 'POST', body: form });
    const json = (await response.json()) as { data?: { token?: string } };
    if (!json.data?.token) throw new ApiError('smsFailed', 502);
    this.token = json.data.token;
  }
  async send(phone: string, text: string, retry = true): Promise<void> {
    if (!this.token) await this.login();
    const form = new FormData();
    form.set('mobile_phone', phone.slice(1));
    form.set('message', text);
    form.set('from', process.env.ESKIZ_FROM ?? '4546');
    const response = await fetch('https://notify.eskiz.uz/api/message/sms/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token}` },
      body: form,
    });
    if (response.status === 401 && retry) {
      this.token = null;
      return this.send(phone, text, false);
    }
    if (!response.ok) throw new ApiError('smsFailed', 502);
  }
}

const provider: SmsProvider | null = env.sms === 'eskiz' ? new Eskiz() : null;

/** SMS ulanmagan va production bo'lsa, telefon orqali kirish o'chiq. */
export const otpAvailable = provider !== null || !env.production;

const hash = (phone: string, code: string) =>
  createHmac('sha256', process.env.AUTH_SECRET ?? '').update(`${phone}:${code}`).digest('hex');

export async function sendOtp(phone: string): Promise<{ devCode?: string }> {
  if (!otpAvailable) throw new ApiError('otpUnavailable', 503);
  await rateLimit(`otp:${phone}`, 5, 3600);
  const recent = await db.otpCode.findFirst({
    where: { phone, usedAt: null, createdAt: { gt: new Date(Date.now() - 45_000) } },
  });
  if (recent) throw new ApiError('otpWait', 429);
  const code = String(randomInt(100_000, 1_000_000));
  await db.otpCode.create({ data: { phone, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + 5 * 60_000) } });
  if (!provider) return { devCode: code };
  await provider.send(phone, `ROYAL LUXURY: kirish kodi ${code}`);
  return {};
}

export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  const otp = await db.otpCode.findFirst({
    where: { phone, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });
  if (!otp) return false;
  // Urinish avval sanaladi: parallel so'rovlar 5 martalik chegarani aylanib o'tolmaydi
  const { count } = await db.otpCode.updateMany({
    where: { id: otp.id, usedAt: null, attempts: { lt: 5 } },
    data: { attempts: { increment: 1 } },
  });
  if (!count || !timingSafeEqual(Buffer.from(otp.codeHash), Buffer.from(hash(phone, code)))) return false;
  const used = await db.otpCode.updateMany({ where: { id: otp.id, usedAt: null }, data: { usedAt: new Date() } });
  return used.count === 1;
}
