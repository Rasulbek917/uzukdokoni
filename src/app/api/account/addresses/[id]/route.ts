import { addressSchema } from '@/lib/address';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { requireUser } from '@/server/session';

type Params = { id: string };

export const PUT = route<Params>(async (request, { id }) => {
  const user = await requireUser();
  const data = await body(request, addressSchema);
  return db.$transaction(async (tx) => {
    if (data.isDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    return tx.address.update({ where: { id, userId: user.id }, data });
  });
});

export const DELETE = route<Params>(async (_request, { id }) => {
  const user = await requireUser();
  await db.address.delete({ where: { id, userId: user.id } });
});
