import { z } from 'zod';
import { phoneSchema } from '@/lib/order';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { hashPassword } from '@/server/password';
import { requireStaff } from '@/server/session';

const schema = z.object({
  name: z.string().trim().min(2, 'required').max(80),
  email: z.email('email').max(120).transform((value) => value.toLowerCase()),
  phone: z.union([z.literal('').transform(() => null), phoneSchema]),
  password: z.string().min(10, 'password').max(200),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'MANAGER']),
});

export const POST = route(async (request) => {
  const user = await requireStaff('SUPER_ADMIN');
  const { password, ...data } = await body(request, schema);
  const created = await db.user.create({ data: { ...data, passwordHash: await hashPassword(password) } });
  await audit(user.id, 'create', 'staff', created.id, data);
  return { id: created.id };
});
