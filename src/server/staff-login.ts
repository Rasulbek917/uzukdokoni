import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { normalizePhone } from '@/lib/phone';
import { db } from './db';
import { env } from './env';
import { hashPassword, verifyPassword } from './password';
import { rateLimit } from './rate-limit';

const passwordSchema = z.object({ login: z.string().trim().min(3).max(120), password: z.string().min(1).max(200) });
let dummy: Promise<string> | null = null;

const digest = (value: string) => createHash('sha256').update(value.normalize('NFKC')).digest();
/** .env / Vercel'dagi ADMIN_EMAIL va ADMIN_PASSWORD ga mosmi (vaqt bo'yicha farqi bilinmaydi). */
const isEnvAdmin = (email: string | undefined, password: string) =>
  Boolean(env.admin && email === env.admin.email && timingSafeEqual(digest(password), digest(env.admin.password)));

/** Xodim kirishi: email/telefon va parol. Foydalanuvchi, null yoki «urinishlar ko'p». */
export async function checkStaffLogin(raw: unknown) {
  const parsed = passwordSchema.safeParse(raw);
  if (!parsed.success) return null;
  // Xodim emaili yoki telefoni bilan kiradi
  const phone = parsed.data.login.includes('@') ? null : normalizePhone(parsed.data.login);
  const where = phone ? { phone } : { email: parsed.data.login.toLowerCase() };
  try {
    await rateLimit(`staff:${phone ?? where.email}`, 8, 900);
  } catch (error) {
    // Baza ishlamasa bu «parol noto'g'ri» emas: xato serverda ko'rinsin
    if (!(error instanceof ApiError)) throw error;
    console.warn('[auth] xodim kirishi: 15 daqiqada 8 tadan ko‘p urinish');
    return 'too_many' as const;
  }
  if (isEnvAdmin(where.email, parsed.data.password)) {
    // Bazada admin bo'lmasa ham (yangi Vercel bazasi) kirish ishlaydi: hisob shu yerda yaratiladi
    const passwordHash = await hashPassword(parsed.data.password);
    const admin = await db.user.upsert({
      where: { email: env.admin!.email },
      update: { role: 'SUPER_ADMIN', active: true, passwordHash },
      create: { email: env.admin!.email, name: 'Admin', role: 'SUPER_ADMIN', passwordHash },
    });
    return { id: admin.id, name: admin.name, email: admin.email };
  }
  const user = await db.user.findUnique({ where });
  // Foydalanuvchi bor-yo'qligi javob vaqtidan bilinmasin
  const stored = user?.passwordHash ?? (await (dummy ??= hashPassword('yo‘q foydalanuvchi')));
  const valid = await verifyPassword(parsed.data.password, stored);
  if (!valid || !user?.passwordHash || !user.active || user.role === 'CUSTOMER') {
    // Sabab faqat server jurnaliga yoziladi (Vercel → Logs), foydalanuvchiga emas
    const reason = !user ? 'bunday email/telefonli foydalanuvchi bazada yo‘q' : !user.passwordHash ? 'parol o‘rnatilmagan' : !valid ? 'parol noto‘g‘ri' : !user.active ? 'hisob o‘chirilgan' : 'xodim emas (CUSTOMER)';
    console.warn(`[auth] xodim kirishi rad etildi: ${reason}`);
    return null;
  }
  return { id: user.id, name: user.name, email: user.email };
}
