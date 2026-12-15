import { addressSchema } from '@/lib/address';
import { ApiError } from '@/lib/api-error';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { requireUser } from '@/server/session';

export const GET = route(async () => {
  const user = await requireUser();
  return db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] });
});

export const POST = route(async (request) => {
  const user = await requireUser();
  const data = await body(request, addressSchema);
  const count = await db.address.count({ where: { userId: user.id } });
  if (count >= 20) throw new ApiError('tooMany', 409);
  const isDefault = data.isDefault || count === 0;
  return db.$transaction(async (tx) => {
    if (isDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    return tx.address.create({ data: { ...data, isDefault, userId: user.id } });
  });
});
