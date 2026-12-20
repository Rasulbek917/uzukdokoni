import 'server-only';
import { randomBytes, randomInt } from 'node:crypto';
import type { z } from 'zod';
import { Prisma, type Order } from '@/generated/prisma/client';
import { ApiError } from '@/lib/api-error';
import { NEXT_STATUS, type OrderStatusId, type orderRequestSchema } from '@/lib/order';
import { couponDiscount, deliveryPrices, findCoupon, resolveItems } from './cart';
import { refreshProduct } from './catalog';
import { after } from 'next/server';
import { db, type Tx } from './db';
import { notifyNewOrder } from './order-notify';
import { paymentOptions } from './payments';

const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
const orderNumber = () => {
  const day = new Date(Date.now() + 5 * 3600_000).toISOString().slice(2, 10).replaceAll('-', '');
  return `RL-${day}-${String(randomInt(0, 100_000)).padStart(5, '0')}`;
};

/** To'lov boshlanmagan onlayn buyurtmalar 24 soatdan keyin bekor bo'ladi, zaxira qaytadi. */
async function expireUnpaid() {
  const stale = await db.order.findMany({
    where: {
      status: 'NEW', paymentStatus: 'PENDING', paymentMethod: { not: 'CASH' }, oneClick: false,
      createdAt: { lt: new Date(Date.now() - 24 * 3600_000) }, payments: { none: { status: 'CREATED' } },
    },
    select: { id: true }, take: 20,
  });
  for (const { id } of stale)
    await db.$transaction(async (tx) => changeStatus(tx, await lockOrder(tx, id), 'CANCELLED', 'Tizim', 'To‘lov 24 soat ichida kelmadi')).catch(console.error);
}

export async function lockOrder(tx: Tx, id: string): Promise<Order> {
  await tx.$queryRaw`SELECT 1 FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
  return tx.order.findUniqueOrThrow({ where: { id } });
}

export async function createOrder(
  input: z.output<typeof orderRequestSchema> & { oneClick?: boolean },
  userId: string | null,
): Promise<{ number: string; accessToken: string; paymentMethod: Order['paymentMethod'] }> {
  const select = { number: true, accessToken: true, paymentMethod: true } as const;
  const repeated = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select });
  if (repeated) return repeated;
  await expireUnpaid();

  const { customer } = input;
  if (!paymentOptions().some((option) => option.id === customer.payment)) throw new ApiError('paymentUnavailable', 409);
  const pickup = customer.delivery === 'PICKUP';
  if (pickup && !input.oneClick && !(await db.store.findFirst({ where: { id: customer.storeId, active: true, pickup: true } })))
    throw new ApiError('validation', 422);

  const created = await db.$transaction(
    async (tx) => {
      const lines = await resolveItems(input.items, tx);
      if (lines.length !== input.items.length) throw new ApiError('cartChanged', 409);
      const short = lines.find((line) => line.quantity < line.requested);
      if (short) throw new ApiError('outOfStock', 409, { key: short.key, stock: short.stock });
      const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);

      const coupon = await findCoupon(input.coupon, tx);
      let discount = 0;
      if (input.coupon) {
        const result = couponDiscount(coupon, subtotal);
        if (result.reason || !coupon) throw new ApiError(result.reason ?? 'couponInvalid', 409);
        discount = result.amount;
        const used = await tx.coupon.updateMany({
          where: { id: coupon.id, OR: [{ usageLimit: null }, { usedCount: { lt: coupon.usageLimit ?? 0 } }] },
          data: { usedCount: { increment: 1 } },
        });
        if (!used.count) throw new ApiError('couponUsed', 409);
      }
      const deliveryPrice = input.oneClick ? 0 : (await deliveryPrices(subtotal - discount))[customer.delivery];

      const order = await tx.order.create({
        data: {
          number: orderNumber(), accessToken: randomBytes(24).toString('base64url'), userId, idempotencyKey: input.idempotencyKey,
          customerName: customer.name, phone: customer.phone, deliveryMethod: customer.delivery, paymentMethod: customer.payment,
          storeId: pickup && customer.storeId ? customer.storeId : null,
          region: pickup ? null : customer.region, district: pickup ? null : customer.district,
          street: pickup ? null : customer.street, landmark: pickup ? null : customer.landmark || null, comment: customer.comment || null,
          subtotal, discount, deliveryPrice, total: subtotal - discount + deliveryPrice,
          couponId: discount ? coupon?.id : null, couponCode: discount ? coupon?.code : null,
          locale: input.locale, oneClick: input.oneClick ?? false,
          items: {
            create: lines.map((line) => ({
              variantId: line.variantId, name: json(line.name), sku: line.sku, image: line.image, details: json(line.details),
              price: line.price, quantity: line.quantity,
            })),
          },
          history: { create: { status: 'NEW' } },
        },
        select: { id: true, ...select },
      });

      // Deadlock bo'lmasligi uchun variantlar doim bir xil tartibda qulflanadi
      for (const line of lines.filter((l) => l.variantId).sort((a, b) => a.key.localeCompare(b.key))) {
        const taken = await tx.inventory.updateMany({
          where: { variantId: line.variantId!, quantity: { gte: line.quantity } }, data: { quantity: { decrement: line.quantity } },
        });
        if (!taken.count) throw new ApiError('outOfStock', 409, { key: line.key });
        const inventory = await tx.inventory.findUniqueOrThrow({ where: { variantId: line.variantId! } });
        await tx.inventoryMovement.create({ data: { inventoryId: inventory.id, delta: -line.quantity, reason: 'SALE', orderId: order.id } });
        await tx.product.update({ where: { id: line.productId! }, data: { popularity: { increment: line.quantity * 3 } } });
        await refreshProduct(line.productId!, tx);
      }
      for (const { design } of lines) {
        if (!design) continue;
        // Nusxa: mijoz keyin dizaynni o'zgartirsa ham, buyurtmadagi parametrlar o'zgarmaydi
        const configuration = await tx.ringConfiguration.create({
          data: {
            ringModelId: design.ringModelId, config: json(design.config), previewUrl: design.previewUrl,
            weightMg: design.quote.weightMg, breakdown: json(design.quote), price: design.quote.total,
          },
        });
        await tx.customRingOrder.create({ data: { orderId: order.id, configurationId: configuration.id, price: design.quote.total } });
      }
      if (userId) {
        await tx.notification.create({ data: { userId, type: 'ORDER', data: { number: order.number, status: 'NEW' } } });
        await tx.cartItem.deleteMany({ where: { cart: { userId } } });
      }
      return { id: order.id, number: order.number, accessToken: order.accessToken, paymentMethod: order.paymentMethod };
    },
    { timeout: 20_000 },
  );
  // Javobdan keyin ishlaydi: mijoz Telegram xabarini kutib qolmaydi
  after(() => notifyNewOrder(created.id).catch((error: unknown) => console.error('[telegram] buyurtma xabari:', error)));
  const { id: _, ...result } = created;
  return result;
}

/** Holatni o'zgartiradi. Bekor qilinganda mahsulot zaxiraga qaytadi. `lockOrder` dan keyin chaqiriladi. */
export async function changeStatus(tx: Tx, order: Order, status: OrderStatusId, actorName: string | null, note?: string) {
  if (!NEXT_STATUS[order.status].includes(status)) throw new ApiError('badTransition', 409);
  await tx.order.update({ where: { id: order.id }, data: { status } });
  await tx.orderStatusHistory.create({ data: { orderId: order.id, status, actorName, note: note || null } });
  if (status === 'CANCELLED') {
    const items = await tx.orderItem.findMany({ where: { orderId: order.id, variantId: { not: null } }, include: { variant: true } });
    for (const item of items.sort((a, b) => a.variantId!.localeCompare(b.variantId!))) {
      const inventory = await tx.inventory.update({ where: { variantId: item.variantId! }, data: { quantity: { increment: item.quantity } } });
      await tx.inventoryMovement.create({ data: { inventoryId: inventory.id, delta: item.quantity, reason: 'RETURN', orderId: order.id } });
      await refreshProduct(item.variant!.productId, tx);
    }
    if (order.couponId) await tx.coupon.update({ where: { id: order.couponId }, data: { usedCount: { decrement: 1 } } });
  }
  if (order.userId)
    await tx.notification.create({ data: { userId: order.userId, type: 'ORDER', data: { number: order.number, status } } });
}
