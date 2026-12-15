import 'server-only';
import { pick } from '@/lib/locale';
import { DELIVERY_METHODS, ORDER_STATUSES, PAYMENT_METHODS } from '@/lib/order';
import { db } from './db';
import { regionName } from './order-view';
import { dayKey, shift, SOLD, within, type Period } from './reports';

export interface Slice {
  label: string;
  total: number;
  count: number;
  id?: string;
}
export interface TopRow {
  name: string;
  image: string | null;
  quantity: number;
  total: number;
  productId: string | null;
}

const DAY = 86_400_000;
export const periodDays = ({ from, to }: Period) => Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
/** Xuddi shu uzunlikdagi oldingi davr: 30 kun oldidagi 30 kun bilan solishtiriladi. */
export const previousPeriod = (period: Period): Period => ({ from: shift(period.from, -periodDays(period)), to: shift(period.from, -1) });

const daysOf = (period: Period) => Array.from({ length: periodDays(period) }, (_, index) => ({ day: shift(period.from, index), total: 0, count: 0 }));

/** Bitta davrning asosiy ko'rsatkichlari va kunlik qatori. */
async function core(period: Period) {
  const createdAt = within(period);
  const [sold, placed, customers] = await Promise.all([
    db.order.findMany({ where: { ...SOLD, createdAt }, select: { createdAt: true, total: true, paymentMethod: true, deliveryMethod: true, region: true } }),
    db.order.findMany({ where: { createdAt }, select: { createdAt: true, status: true } }),
    db.user.findMany({ where: { role: 'CUSTOMER', createdAt }, select: { createdAt: true } }),
  ]);
  const days = daysOf(period);
  const byDay = new Map(days.map((row) => [row.day, row]));
  for (const order of sold) {
    const row = byDay.get(dayKey(order.createdAt));
    if (row) {
      row.total += Number(order.total);
      row.count++;
    }
  }
  const joined = daysOf(period);
  const joinedByDay = new Map(joined.map((row) => [row.day, row]));
  for (const user of customers) {
    const row = joinedByDay.get(dayKey(user.createdAt));
    if (row) row.total++;
  }
  const total = days.reduce((sum, row) => sum + row.total, 0);
  return {
    days, joined, orders: sold, all: placed,
    total, sold: sold.length, average: sold.length ? Math.round(total / sold.length) : 0, placed: placed.length, customers: customers.length,
    cancelled: placed.length ? (placed.filter((order) => order.status === 'CANCELLED').length / placed.length) * 100 : 0,
  };
}

const add = (map: Map<string, Slice>, key: string, label: string, total: number, count = 1) => {
  const found = map.get(key);
  if (found) {
    found.total += total;
    found.count += count;
  } else map.set(key, { id: key, label, total, count });
};
const sorted = (map: Map<string, Slice>) => [...map.values()].sort((a, b) => b.total - a.total || b.count - a.count);

export async function statistics(period: Period) {
  const where = { order: { ...SOLD, createdAt: within(period) } };
  const [now, before, items, customs, metals] = await Promise.all([
    core(period), core(previousPeriod(period)),
    db.orderItem.findMany({
      where,
      select: {
        name: true, price: true, quantity: true, image: true, sku: true,
        variant: { select: { productId: true, metal: { select: { code: true } }, product: { select: { categories: { select: { category: { select: { slug: true, name: true } } }, where: { category: { active: true } }, orderBy: { category: { sortOrder: 'asc' } }, take: 1 } } } } },
      },
    }),
    db.customRingOrder.findMany({ where, select: { price: true, configuration: { select: { config: true, ringModel: { select: { name: true, image: true } } } } } }),
    db.metal.findMany({ select: { code: true, name: true } }),
  ]);

  const [top, categories, byMetal, methods, delivery, regions] = [new Map<string, TopRow>(), new Map<string, Slice>(), new Map<string, Slice>(), new Map<string, Slice>(), new Map<string, Slice>(), new Map<string, Slice>()];
  const metalName = (code: string | undefined) => pick(metals.find((metal) => metal.code === code)?.name, 'uz') || 'Noma’lum';
  const rank = (key: string, row: TopRow) => {
    const found = top.get(key);
    if (found) {
      found.quantity += row.quantity;
      found.total += row.total;
    } else top.set(key, row);
  };
  for (const { variant, name, sku, image, quantity, price } of items) {
    const total = Number(price) * quantity;
    const productId = variant?.productId ?? null;
    const category = variant?.product.categories[0]?.category;
    rank(productId ?? sku, { name: pick(name, 'uz'), image, quantity, total, productId });
    // Uzuk bir necha bo'limda tursa ham bir marta, birinchi bo'limida sanaladi
    add(categories, category?.slug ?? '-', category ? pick(category.name, 'uz') : 'Bo‘limsiz', total, quantity);
    add(byMetal, variant?.metal.code ?? '-', metalName(variant?.metal.code), total, quantity);
  }
  for (const { price, configuration } of customs) {
    const name = `Maxsus uzuk: ${pick(configuration.ringModel.name, 'uz')}`;
    const metal = (configuration.config as { metal?: string } | null)?.metal;
    rank(name, { name, image: configuration.ringModel.image, quantity: 1, total: Number(price), productId: null });
    add(categories, 'maxsus', 'Maxsus uzuklar', Number(price));
    add(byMetal, metal ?? '-', metalName(metal), Number(price));
  }
  for (const order of now.orders) {
    const total = Number(order.total);
    add(methods, order.paymentMethod, '', total);
    add(delivery, order.deliveryMethod, '', total);
    if (order.deliveryMethod !== 'PICKUP') add(regions, order.region ?? '-', regionName(order.region, 'uz') || 'Hudud yozilmagan', total);
  }
  // Barcha berilgan buyurtmalar, hafta kuni va ikki soatlik oraliq bo'yicha (Toshkent vaqti)
  const hours = Array.from({ length: 7 }, () => Array<number>(12).fill(0));
  for (const { createdAt } of now.all) {
    const at = new Date(createdAt.getTime() + 5 * 3600_000);
    hours[(at.getUTCDay() + 6) % 7]![Math.floor(at.getUTCHours() / 2)]!++;
  }
  return {
    period, now, before, hours,
    top: [...top.values()].sort((a, b) => b.total - a.total).slice(0, 10),
    categories: sorted(categories), metals: sorted(byMetal), regions: sorted(regions),
    methods: PAYMENT_METHODS.flatMap((id) => methods.get(id) ?? []).sort((a, b) => b.total - a.total),
    delivery: DELIVERY_METHODS.flatMap((id) => delivery.get(id) ?? []).sort((a, b) => b.total - a.total),
    statuses: ORDER_STATUSES.map((status) => ({ status, count: now.all.filter((order) => order.status === status).length })),
  };
}

/** Davrga bog'liq bo'lmagan, hozirgi holat. */
export async function shopState() {
  const [total, telegram, identity, buyers, stock] = await Promise.all([
    db.user.count({ where: { role: 'CUSTOMER' } }),
    db.user.count({ where: { role: 'CUSTOMER', telegramId: { not: null } } }),
    db.identity.count({ where: { user: { role: 'CUSTOMER' } } }),
    // Mehmon bo'lib olganlar ham kirsin: xaridor telefon raqami bo'yicha ajratiladi
    db.order.groupBy({ by: ['phone'], where: SOLD, _count: true }),
    db.$queryRaw<[{ units: bigint; value: bigint | null; empty: bigint; variants: bigint }]>`
      SELECT COALESCE(SUM(i."quantity"), 0)::bigint AS units, COALESCE(SUM(i."quantity" * v."price"), 0)::bigint AS value, COUNT(*) FILTER (WHERE i."quantity" = 0) AS empty, COUNT(*) AS variants
      FROM "Inventory" i JOIN "ProductVariant" v ON v."id" = i."variantId" JOIN "Product" p ON p."id" = v."productId" WHERE v."active" AND p."status" = 'ACTIVE'`,
  ]);
  const [row] = stock;
  return {
    customers: { total, telegram, identity, buyers: buyers.length, repeat: buyers.filter((buyer) => buyer._count > 1).length },
    stock: { units: Number(row.units), value: Number(row.value ?? 0), empty: Number(row.empty), variants: Number(row.variants) },
  };
}
