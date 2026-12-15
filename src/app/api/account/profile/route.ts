import { z } from 'zod';
import { nameSchema } from '@/lib/order';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { requireUser } from '@/server/session';

// Telefon kirish kaliti bo'lgani uchun bu yerda o'zgarmaydi
const schema = z.object({
  name: nameSchema,
  email: z.union([z.literal(''), z.email('email').max(120)]),
});

export const PATCH = route(async (request) => {
  const user = await requireUser();
  const { name, email } = await body(request, schema);
  // Google yoki xodim hisobidagi email kirish uchun ishlatiladi: faqat telefon mijozlari o'zgartira oladi
  const editable = user.role === 'CUSTOMER' && !(await db.account.count({ where: { userId: user.id } }));
  await db.user.update({ where: { id: user.id }, data: { name, ...(editable && { email: email.toLowerCase() || null }) } });
});
