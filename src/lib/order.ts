import { z } from 'zod';
import { normalizePhone } from './phone';
import { REGIONS } from './regions';

export const DELIVERY_METHODS = ['PICKUP', 'COURIER', 'REGIONAL'] as const;
export type DeliveryMethodId = (typeof DELIVERY_METHODS)[number];
export const PAYMENT_METHODS = ['CASH', 'CLICK', 'PAYME', 'UZUM', 'CARD'] as const;
export type PaymentMethodId = (typeof PAYMENT_METHODS)[number];
export const ORDER_STATUSES = ['NEW', 'CONFIRMED', 'PREPARING', 'READY', 'SHIPPING', 'DELIVERED', 'CANCELLED'] as const;
export type OrderStatusId = (typeof ORDER_STATUSES)[number];
export const PRODUCTION_STATUSES = ['REVIEW', 'DESIGN', 'CASTING', 'SETTING', 'POLISHING', 'DONE'] as const;

/** Qaysi holatdan qaysi holatga o'tish mumkin. */
export const NEXT_STATUS: Record<OrderStatusId, OrderStatusId[]> = {
  NEW: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'READY', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['SHIPPING', 'DELIVERED', 'CANCELLED'],
  SHIPPING: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const MAX_QUANTITY = 10;
export const cartItemsSchema = z
  .array(
    z.union([
      z.strictObject({ variantId: z.string().max(40), quantity: z.number().int().min(1).max(MAX_QUANTITY) }),
      z.strictObject({ designCode: z.string().max(40), quantity: z.literal(1) }),
    ]),
  )
  .max(40);
export type CartItemInput = z.infer<typeof cartItemsSchema>[number];

/* Xato matnlari — messages/*.json dagi `errors` kalitlari */
export const phoneSchema = z.string().transform((value, ctx) => {
  const phone = normalizePhone(value);
  if (phone) return phone;
  ctx.addIssue({ code: 'custom', message: 'phone' });
  return z.NEVER;
});
export const nameSchema = z.string().trim().min(3, 'name').max(80, 'tooLong');
const optional = (max: number) => z.string().trim().max(max, 'tooLong').default('');

export const checkoutSchema = z
  .object({
    name: nameSchema,
    phone: phoneSchema,
    delivery: z.enum(DELIVERY_METHODS),
    storeId: optional(40),
    region: optional(40),
    district: optional(80),
    street: optional(160),
    landmark: optional(160),
    comment: optional(500),
    payment: z.enum(PAYMENT_METHODS),
  })
  .superRefine((value, ctx) => {
    const need = (path: string, ok: boolean, message = 'required') => {
      if (!ok) ctx.addIssue({ code: 'custom', path: [path], message });
    };
    if (value.delivery === 'PICKUP') return need('storeId', value.storeId !== '');
    need('region', value.region in REGIONS);
    need('district', value.district.length >= 2);
    need('street', value.street.length >= 4);
  });
export type CheckoutInput = z.input<typeof checkoutSchema>;

export const orderRequestSchema = z.object({
  items: cartItemsSchema.min(1),
  coupon: z.string().trim().max(30).nullish(),
  locale: z.enum(['uz', 'ru', 'en']),
  idempotencyKey: z.uuid(),
  customer: checkoutSchema,
});

export const oneClickSchema = z.object({
  variantId: z.string().max(40),
  name: nameSchema,
  phone: phoneSchema,
  locale: z.enum(['uz', 'ru', 'en']),
  idempotencyKey: z.uuid(),
});
