import { revalidatePath } from 'next/cache';
import { orderRequestSchema } from '@/lib/order';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { createOrder } from '@/server/orders';
import { paymentUrl } from '@/server/payments';
import { currentUser } from '@/server/session';

export const POST = route(async (request) => {
  const input = await body(request, orderRequestSchema);
  const user = await currentUser();
  const { number, accessToken, paymentMethod } = await createOrder(input, user?.id ?? null);
  revalidatePath('/[locale]/product/[slug]', 'page'); // zaxira o'zgardi
  const order = await db.order.findUniqueOrThrow({ where: { number }, select: { number: true, accessToken: true, total: true } });
  return { number, token: accessToken, paymentUrl: paymentUrl(paymentMethod, order, input.locale) };
}, { limit: ['order', 12, 600] });
