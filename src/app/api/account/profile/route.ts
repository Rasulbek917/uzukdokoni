import { z } from 'zod';
import { nameSchema } from '@/lib/order';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { requireUser } from '@/server/session';

// Telefon va email kirish kaliti: email /api/account/credentials orqali almashadi
const schema = z.object({ name: nameSchema });

export const PATCH = route(async (request) => {
  const user = await requireUser();
  const { name } = await body(request, schema);
  await db.user.update({ where: { id: user.id }, data: { name } });
});
