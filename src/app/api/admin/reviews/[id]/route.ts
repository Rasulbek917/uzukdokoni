import { z } from 'zod';
import { refreshSite } from '@/server/admin';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { requireStaff } from '@/server/session';

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  const user = await requireStaff('ADMIN');
  const { status } = await body(request, z.object({ status: z.enum(['APPROVED', 'REJECTED']) }));
  await db.$transaction(async (tx) => {
    const { productId } = await tx.review.update({ where: { id }, data: { status } });
    const { _sum, _count } = await tx.review.aggregate({ where: { productId, status: 'APPROVED' }, _sum: { rating: true }, _count: true });
    await tx.product.update({ where: { id: productId }, data: { ratingSum: _sum.rating ?? 0, ratingCount: _count } });
    await audit(user.id, status.toLowerCase(), 'reviews', id, undefined, tx);
  });
  refreshSite();
});
