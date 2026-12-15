import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { requireUser } from '@/server/session';

const schema = z.object({
  productId: z.string().max(40),
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().min(10, 'reviewShort').max(1000, 'tooLong'),
});

/** Faqat shu uzukni olgan mijoz sharh yozadi; sharh admin tasdig'idan keyin chiqadi. */
export const POST = route(async (request) => {
  const user = await requireUser();
  const data = await body(request, schema);
  const bought = await db.orderItem.count({
    where: { variant: { productId: data.productId }, order: { userId: user.id, status: 'DELIVERED' } },
  });
  if (!bought) throw new ApiError('reviewNotBought', 403);
  await db.review.create({ data: { ...data, userId: user.id } });
}, { limit: ['review', 10, 3600] });
