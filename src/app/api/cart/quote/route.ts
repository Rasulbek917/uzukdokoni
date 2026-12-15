import { z } from 'zod';
import { LOCALES } from '@/lib/locale';
import { cartItemsSchema } from '@/lib/order';
import { quoteCart } from '@/server/cart';
import { body, route } from '@/server/http';

const schema = z.object({ items: cartItemsSchema, coupon: z.string().max(30).nullish(), locale: z.enum(LOCALES) });

export const POST = route(async (request) => {
  const { items, coupon, locale } = await body(request, schema);
  return quoteCart(items, coupon, locale);
}, { limit: ['quote', 240, 60] });
