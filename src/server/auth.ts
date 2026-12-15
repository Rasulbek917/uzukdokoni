import 'server-only';
import { PrismaAdapter } from '@auth/prisma-adapter';
import NextAuth, { type DefaultSession } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { z } from 'zod';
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
        } catch {
          return null;
        }
        const user = await db.user.findUnique({ where });
        // Foydalanuvchi bor-yo'qligi javob vaqtidan bilinmasin
        const stored = user?.passwordHash ?? (await (dummy ??= hashPassword('yo‘q foydalanuvchi')));
        const valid = await verifyPassword(parsed.data.password, stored);
        if (!valid || !user?.passwordHash || !user.active || user.role === 'CUSTOMER') return null;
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
