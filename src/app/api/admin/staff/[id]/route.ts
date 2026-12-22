import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { phoneSchema } from '@/lib/order';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { retireEnvAdmin } from '@/server/env-admin';
import { hashPassword } from '@/server/password';
import { requireStaff } from '@/server/session';

const schema = z.object({
  name: z.string().trim().min(2, 'required').max(80),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'MANAGER']),
  phone: z.union([z.literal('').transform(() => null), phoneSchema]),
  active: z.boolean(),
  password: z.union([z.literal(''), z.string().min(10, 'password').max(200)]),
});

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  const user = await requireStaff('SUPER_ADMIN');
  const { password, ...data } = await body(request, schema);
  // O'zini o'zi huquqsiz qoldirib, panelni egasiz qoldirmasligi uchun
  if (id === user.id && (data.role !== 'SUPER_ADMIN' || !data.active)) throw new ApiError('selfRole', 409);
  // O'z paroli faqat eski parolni bilgan holda almashadi: Sozlamalar → Login va parol
  if (id === user.id && password) throw new ApiError('selfPassword', 409);
  // Raqam almashsa, eski raqam egasining Telegrami endi kira olmaydi
  const before = await db.user.findUnique({ where: { id }, select: { phone: true, email: true } });
  const { count } = await db.user.updateMany({ where: { id, role: { not: 'CUSTOMER' } }, data: { ...data, ...(before?.phone !== data.phone && { telegramId: null, telegramUsername: null }), ...(password && { passwordHash: await hashPassword(password), credentialsChangedAt: new Date() }) } });
  if (!count) throw new ApiError('notFound', 404);
  if (password) await retireEnvAdmin(before?.email ?? null);
  await audit(user.id, 'update', 'staff', id, { ...data, passwordChanged: Boolean(password) });
});
