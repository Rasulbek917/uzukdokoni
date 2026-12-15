import { z } from 'zod';
import { cartItemsSchema } from '@/lib/order';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { requireUser } from '@/server/session';

export const GET = route(async () => {
  const user = await requireUser();
  const items = await db.cartItem.findMany({
    where: { cart: { userId: user.id } }, orderBy: { createdAt: 'asc' }, include: { configuration: { include: { saved: true } } },
  });
  return items.flatMap((item) =>
    item.variantId
      ? { variantId: item.variantId, quantity: item.quantity }
      : item.configuration?.saved
        ? { designCode: item.configuration.saved.shareCode, quantity: 1 }
        : [],
  );
});

export const PUT = route(async (request) => {
  const user = await requireUser();
  const { items } = await body(request, z.object({ items: cartItemsSchema }));
  const variants = items.filter((i) => 'variantId' in i);
  const designs = items.filter((i) => 'designCode' in i);
  const [known, saved] = await Promise.all([
    db.productVariant.findMany({ where: { id: { in: variants.map((i) => i.variantId) } }, select: { id: true } }),
    db.savedRingDesign.findMany({ where: { shareCode: { in: designs.map((i) => i.designCode) } }, select: { configurationId: true } }),
  ]);
  const ids = new Set(known.map((v) => v.id));
  await db.$transaction(async (tx) => {
    const cart = await tx.cart.upsert({ where: { userId: user.id }, update: { updatedAt: new Date() }, create: { userId: user.id } });
    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    await tx.cartItem.createMany({
      data: [
        ...variants.filter((i) => ids.has(i.variantId)).map((i) => ({ cartId: cart.id, variantId: i.variantId, quantity: i.quantity })),
        ...saved.map((s) => ({ cartId: cart.id, configurationId: s.configurationId, quantity: 1 })),
      ],
      skipDuplicates: true,
    });
  });
});
