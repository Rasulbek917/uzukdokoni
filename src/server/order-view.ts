import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { pick, type Locale } from '@/lib/locale';
import { REGIONS, type RegionCode } from '@/lib/regions';
import { ringConfigSchema } from '@/lib/ring-config';
import { describeRing } from './cart';
import { db } from './db';
import { getRingOptions } from './ring-options';

const include = {
  store: true,
  items: { include: { variant: { select: { product: { select: { slug: true, status: true } } } } } },
  customRings: { include: { configuration: { include: { ringModel: true } } } },
  history: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.OrderInclude;

export const regionName = (region: string | null, locale: Locale) => (region && region in REGIONS ? REGIONS[region as RegionCode][locale] : region);

/** Mijozga ko'rinadigan buyurtma: menejer izohlari va ichki ma'lumotlar chiqarilmaydi. */
export async function getOrderByToken(token: string, locale: Locale) {
  const order = await db.order.findUnique({ where: { accessToken: token }, include });
  if (!order) return null;
  const options = order.customRings.length ? await getRingOptions() : null;
  return {
    id: order.id, number: order.number, token: order.accessToken, status: order.status, customerName: order.customerName, phone: order.phone,
    delivery: order.deliveryMethod, payment: order.paymentMethod, paymentStatus: order.paymentStatus, oneClick: order.oneClick,
    address: order.store
      ? `${pick(order.store.name, locale)}, ${pick(order.store.address, locale)}`
      : [regionName(order.region, locale), order.district, order.street, order.landmark].filter(Boolean).join(', '),
    subtotal: Number(order.subtotal), discount: Number(order.discount), deliveryPrice: Number(order.deliveryPrice), total: Number(order.total), rawTotal: order.total,
    createdAt: order.createdAt.toISOString(),
    history: order.history.map((h) => ({ status: h.status, at: h.createdAt.toISOString() })),
    items: [
      ...order.items.map((item) => ({
        id: item.id, name: pick(item.name, locale), details: pick(item.details, locale), sku: item.sku, image: item.image, price: Number(item.price), quantity: item.quantity,
        slug: item.variant?.product.status === 'ACTIVE' ? item.variant.product.slug : null, production: null,
      })),
      ...order.customRings.map(({ id, configuration, price, production }) => {
        const config = ringConfigSchema.safeParse(configuration.config);
        return {
          id, name: pick(configuration.ringModel.name, locale), details: config.success && options ? describeRing(options, config.data)[locale] : '',
          sku: '', image: configuration.previewUrl ?? configuration.ringModel.image, price: Number(price), quantity: 1, slug: null, production,
        };
      }),
    ],
  };
}
