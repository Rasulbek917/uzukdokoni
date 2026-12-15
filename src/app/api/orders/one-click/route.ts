import { revalidatePath } from 'next/cache';
import { oneClickSchema } from '@/lib/order';
import { body, route } from '@/server/http';
import { createOrder } from '@/server/orders';
import { currentUser } from '@/server/session';

/** Bir bosishda buyurtma: manzil va to'lovni menejer telefon orqali aniqlaydi. */
export const POST = route(async (request) => {
  const { variantId, name, phone, locale, idempotencyKey } = await body(request, oneClickSchema);
  const user = await currentUser();
  const order = await createOrder(
    {
      items: [{ variantId, quantity: 1 }], locale, idempotencyKey, oneClick: true,
      customer: { name, phone, delivery: 'PICKUP', payment: 'CASH', storeId: '', region: '', district: '', street: '', landmark: '', comment: '' },
    },
    user?.id ?? null,
  );
  revalidatePath('/[locale]/product/[slug]', 'page'); // zaxira o'zgardi
  return { number: order.number, token: order.accessToken };
}, { limit: ['one-click', 6, 600] });
