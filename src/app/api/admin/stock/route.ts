import { z } from 'zod';
import { adjustStock, refreshSite } from '@/server/admin';
import { audit } from '@/server/audit';
import { refreshProduct } from '@/server/catalog';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { requireStaff } from '@/server/session';

export const PATCH = route(async (request) => {
  const user = await requireStaff('ADMIN');
  const { variantId, quantity, quantityWas } = await body(request, z.object({ variantId: z.string().max(40), quantity: z.number().int().min(0).max(100_000), quantityWas: z.number().int().min(0) }));
  await db.$transaction(async (tx) => {
    const { productId } = await tx.productVariant.findUniqueOrThrow({ where: { id: variantId } });
    await adjustStock(tx, variantId, quantity - quantityWas);
    await refreshProduct(productId, tx);
    await audit(user.id, 'stock', 'variants', variantId, { delta: quantity - quantityWas }, tx);
  });
  refreshSite();
});
