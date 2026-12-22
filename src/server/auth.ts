import 'server-only';
import { PrismaAdapter } from '@auth/prisma-adapter';
import NextAuth, { CredentialsSignin, type DefaultSession } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { z } from 'zod';
import { normalizePhone } from '@/lib/phone';
import { db } from './db';
import { env } from './env';
import { verifyOtp } from './otp';
import { checkStaffLogin } from './staff-login';
import { verifyTelegramLogin } from './telegram';

declare module 'next-auth' {
  interface Session {
    user: { id: string } & DefaultSession['user'];
    /** Kirilgan payt (ms) va usuli (staff — parol, telegram, otp, google) */
    signedInAt?: number;
    via?: string;
  }
}

const otpSchema = z.object({ phone: z.string(), code: z.string().regex(/^\d{6}$/) });
const telegramSchema = z.object({ secret: z.string().min(20).max(64), code: z.string().regex(/^\d{6}$/) });

/** Urinishlar ko'p bo'lganini mijoz «parol noto'g'ri» dan ajrata olsin. */
class TooManyAttempts extends CredentialsSignin {
  override code = 'too_many';
}

/** Xodim kirishi (next-auth uchun o'ram): urinishlar ko'pligi alohida kod bilan qaytadi. */
async function staffAuthorize(raw: unknown) {
  const result = await checkStaffLogin(raw);
  if (result === 'too_many') throw new TooManyAttempts();
  return result;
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
      authorize: staffAuthorize,
    }),
  ],
  callbacks: {
    jwt({ token, user, account }) {
      if (user?.id) {
        token.sub = user.id;
        token.signedInAt = Date.now();
        token.via = account?.provider;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? '';
      if (typeof token.signedInAt === 'number') session.signedInAt = token.signedInAt;
      if (typeof token.via === 'string') session.via = token.via;
      return session;
    },
  },
});
