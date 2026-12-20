import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { PrismaAdapter } from '@auth/prisma-adapter';
import NextAuth, { CredentialsSignin, type DefaultSession } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { normalizePhone } from '@/lib/phone';
import { db } from './db';
import { env } from './env';
import { verifyOtp } from './otp';
import { hashPassword, verifyPassword } from './password';
import { rateLimit } from './rate-limit';
import { verifyTelegramLogin } from './telegram';

declare module 'next-auth' {
  interface Session {
    user: { id: string } & DefaultSession['user'];
  }
}

const otpSchema = z.object({ phone: z.string(), code: z.string().regex(/^\d{6}$/) });
const telegramSchema = z.object({ secret: z.string().min(20).max(64), code: z.string().regex(/^\d{6}$/) });
const passwordSchema = z.object({ login: z.string().trim().min(3).max(120), password: z.string().min(1).max(200) });
let dummy: Promise<string> | null = null;

const digest = (value: string) => createHash('sha256').update(value.normalize('NFKC')).digest();
/** .env / Vercel'dagi ADMIN_EMAIL va ADMIN_PASSWORD ga mosmi (vaqt bo'yicha farqi bilinmaydi). */
const isEnvAdmin = (email: string | undefined, password: string) =>
  Boolean(env.admin && email === env.admin.email && timingSafeEqual(digest(password), digest(env.admin.password)));

/** Urinishlar ko'p bo'lganini mijoz «parol noto'g'ri» dan ajrata olsin. */
class TooManyAttempts extends CredentialsSignin {
  override code = 'too_many';
}

export const { handlers, auth, signOut } = NextAuth({
  adapter: PrismaAdapter(db as never),
  session: { strategy: 'jwt', maxAge: 30 * 24 * 3600 },
  trustHost: true,
  pages: { signIn: '/login', error: '/login' },
  providers: [
    ...(env.google ? [Google({ allowDangerousEmailAccountLinking: false })] : []),
    Credentials({
      id: 'telegram',
      credentials: { secret: {}, code: {} },
      async authorize(raw) {
        const parsed = telegramSchema.safeParse(raw);
        const user = parsed.success ? await verifyTelegramLogin(parsed.data.secret, parsed.data.code) : null;
        return user?.active ? { id: user.id, name: user.name } : null;
      },
    }),
    Credentials({
      id: 'otp',
      credentials: { phone: {}, code: {} },
      async authorize(raw) {
        const parsed = otpSchema.safeParse(raw);
        const phone = parsed.success ? normalizePhone(parsed.data.phone) : null;
        if (!parsed.success || !phone || !(await verifyOtp(phone, parsed.data.code))) return null;
        const user = await db.user.upsert({ where: { phone }, update: {}, create: { phone } });
        return user.active ? { id: user.id, name: user.name } : null;
      },
    }),
    Credentials({
      id: 'staff',
      credentials: { login: {}, password: {} },
      async authorize(raw) {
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
          throw new TooManyAttempts();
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
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? '';
      return session;
    },
  },
});
