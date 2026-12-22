import 'server-only';
import { ApiError } from '@/lib/api-error';
import { minPassword, type CredentialsInput } from '@/lib/credentials';
import { audit } from './audit';
import { db } from './db';
import { env } from './env';
import { retireEnvAdmin } from './env-admin';
import { hashPassword, verifyPassword } from './password';
import { rateLimit } from './rate-limit';
import { freshCodeLogin } from './session';

const fail = (path: string, message: string) => new ApiError('validation', 422, [{ path, message }]);

/** Forma uchun holat: login, parol bormi, hozirgi parol so'raladimi. */
export async function credentialsState(userId: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, phone: true, role: true, passwordHash: true, _count: { select: { accounts: true } } } });
  const staff = user.role !== 'CUSTOMER';
  const hasPassword = Boolean(user.passwordHash);
  return {
    email: user.email ?? '', phone: user.phone, staff, hasPassword,
    // Google bilan ochilgan mijoz hisobida email Google'niki bo'lib qoladi
    emailFixed: !staff && user._count.accounts > 0,
    // Parolini unutgan odam Telegram/SMS/Google orqali qayta kirsa, 15 daqiqa ichida yangi parol qo'ya oladi
    needsCurrent: hasPassword && !(await freshCodeLogin()),
  };
}
export type CredentialsState = Awaited<ReturnType<typeof credentialsState>>;

/** O'z login va parolini almashtirish: xodim ham, mijoz ham. Parol almashsa, boshqa qurilmalar chiqib ketadi. */
export async function changeCredentials(userId: string, input: CredentialsInput) {
  const state = await credentialsState(userId);
  const email = state.emailFixed ? state.email : input.email;
  const emailChanged = email !== state.email;
  const { newPassword, currentPassword } = input;
  const login = email || state.phone;
  if (!emailChanged && !newPassword) return { login, passwordChanged: false };

  if (newPassword && newPassword.length < minPassword(state.staff)) throw fail('newPassword', state.staff ? 'password' : 'passwordShort');
  if (!login && (newPassword || state.hasPassword)) throw fail('email', 'loginNeeded');
  if (state.staff && !email && emailChanged) throw fail('email', 'required');
  if (state.needsCurrent) {
    await rateLimit(`credentials:${userId}`, 8, 900);
    const { passwordHash } = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
    if (!passwordHash || !(await verifyPassword(currentPassword, passwordHash))) throw fail('currentPassword', 'currentPassword');
  }
  // ADMIN_EMAIL ni mijoz o'ziga olib qo'ysa, keyingi admin kirishi uning hisobini boshliqqa aylantirardi
  const reserved = emailChanged && email === env.admin?.email && !(await isOwner(userId));
  if (reserved || (emailChanged && email && (await db.user.count({ where: { email, id: { not: userId } } })))) throw fail('email', 'loginTaken');

  const passwordHash = newPassword ? await hashPassword(newPassword) : null;
  await db.$transaction(async (tx) => {
    if (state.staff) await retireEnvAdmin(state.email || null, tx);
    await tx.user.update({
      where: { id: userId },
      data: { ...(emailChanged && { email: email || null, emailVerified: null }), ...(passwordHash && { passwordHash, credentialsChangedAt: new Date() }) },
    });
    await audit(userId, 'credentials', state.staff ? 'staff' : 'customer', userId, { loginChanged: emailChanged, passwordChanged: Boolean(passwordHash) }, tx);
  });
  return { login, passwordChanged: Boolean(passwordHash) };
}

const isOwner = async (id: string) => (await db.user.count({ where: { id, role: 'SUPER_ADMIN' } })) > 0;
