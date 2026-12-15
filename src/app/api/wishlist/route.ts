import { z } from 'zod';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { requireUser } from '@/server/session';

export const GET = route(async () => {
  const user = await requireUser();
  const items = await db.wishlistItem.findMany({ where: { wishlist: { userId: user.id } }, orderBy: { createdAt: 'desc' } });
  return items.map((item) => item.productId);
});

export const PUT = route(async (request) => {
  const user = await requireUser();
  const { ids } = await body(request, z.object({ ids: z.array(z.string().max(40)).max(200) }));
  const known = await db.product.findMany({ where: { id: { in: ids } }, select: { id: true } });
  await db.$transaction(async (tx) => {
    const list = await tx.wishlist.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
    await tx.wishlistItem.deleteMany({ where: { wishlistId: list.id, productId: { notIn: ids } } });
    await tx.wishlistItem.createMany({ data: known.map((p) => ({ wishlistId: list.id, productId: p.id })), skipDuplicates: true });
  });
});
