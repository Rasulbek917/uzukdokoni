import 'server-only';
import { cache } from 'react';
import { ApiError } from '@/lib/api-error';
import { auth } from './auth';
import { db } from './db';

export type StaffRole = 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER';

/** Rol va holat tokendan emas, bazadan o'qiladi: huquq olib qo'yilsa darhol kuchga kiradi. */
export const currentUser = cache(async () => {
  const session = await auth();
  if (!session?.user.id) return null;
  const user = await db.user.findFirst({
    where: { id: session.user.id, active: true },
    select: { id: true, name: true, email: true, phone: true, role: true, locale: true, image: true, onboardedAt: true, credentialsChangedAt: true },
  });
  if (!user) return null;
  const { credentialsChangedAt, ...rest } = user;
  // Parol almashgandan oldin ochilgan seans (boshqa qurilma) endi yaroqsiz
  return credentialsChangedAt && (session.signedInAt ?? 0) < credentialsChangedAt.getTime() ? null : rest;
});
export type CurrentUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

/** Oxirgi 15 daqiqada parolsiz (Telegram, SMS kod, Google) kirganmi: hisob egasi ekani hozirgina tasdiqlangan. */
export async function freshCodeLogin() {
  const session = await auth();
  return Boolean(session?.via && session.via !== 'staff' && Date.now() - (session.signedInAt ?? 0) < 15 * 60_000);
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new ApiError('unauthorized', 401);
  return user;
}

const LEVEL = { CUSTOMER: 0, MANAGER: 1, ADMIN: 2, SUPER_ADMIN: 3 } as const;
export const hasRole = (role: keyof typeof LEVEL, minimum: StaffRole) => LEVEL[role] >= LEVEL[minimum];

/** MANAGER — buyurtmalar, ADMIN — katalog va kontent, SUPER_ADMIN — xodimlar. */
export async function requireStaff(minimum: StaffRole = 'MANAGER') {
  const user = await requireUser();
  if (!hasRole(user.role, minimum)) throw new ApiError('forbidden', 403);
  return user;
}
