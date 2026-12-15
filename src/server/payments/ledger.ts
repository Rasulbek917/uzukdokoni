import 'server-only';
import type { Order, Payment } from '@/generated/prisma/client';
import { db, type Tx } from '../db';
import { changeStatus, lockOrder } from '../orders';

export type Provider = 'CLICK' | 'PAYME';
export interface LedgerContext {
  tx: Tx;
  order: Order;
  payment: Payment | null;
}

/* Click va Payme uchun umumiy qism: qulflash, pul tushishi va qaytarilishi. */

export const awaitsPayment = (order: Order) => order.paymentStatus === 'PENDING' && order.status !== 'CANCELLED';

export async function orderIdByNumber(number: unknown) {
  if (typeof number !== 'string') return null;
  return (await db.order.findUnique({ where: { number }, select: { id: true } }))?.id ?? null;
}

export const findPayment = (provider: Provider, providerTransactionId: string) =>
  db.payment.findUnique({ where: { provider_providerTransactionId: { provider, providerTransactionId } } });

/** Buyurtma qulfi ostida bajaradi: bir xil so'rov ikki marta parallel kelsa ham navbatga turadi. */
export function withOrder<T>(
  provider: Provider,
  orderId: string,
  providerTransactionId: string,
  action: (context: LedgerContext) => Promise<T>,
) {
  return db.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    const payment = await tx.payment.findUnique({ where: { provider_providerTransactionId: { provider, providerTransactionId } } });
    return action({ tx, order, payment });
  });
}

/** Buyurtma faqat shu yerda, provayder tasdig'idan keyin «to'langan» bo'ladi. */
export async function performPayment({ tx, order }: LedgerContext, payment: Payment) {
  const updated = await tx.payment.update({ where: { id: payment.id }, data: { status: 'PERFORMED', performedAt: new Date() } });
  await tx.order.update({ where: { id: order.id }, data: { paymentStatus: 'PAID' } });
  if (order.userId) await tx.notification.create({ data: { userId: order.userId, type: 'PAYMENT', data: { number: order.number } } });
  return updated;
}

/** To'lanmagan tranzaksiya bekor bo'ladi; to'langani qaytariladi va buyurtma ham to'xtaydi. */
export async function cancelPayment({ tx, order }: LedgerContext, payment: Payment, reason: number | null) {
  const refunded = payment.status === 'PERFORMED';
  const updated = await tx.payment.update({
    where: { id: payment.id },
    data: { status: refunded ? 'REFUNDED' : 'CANCELLED', cancelReason: reason, cancelledAt: new Date() },
  });
  if (!refunded) return updated;
  await tx.order.update({ where: { id: order.id }, data: { paymentStatus: 'REFUNDED' } });
  if (order.status !== 'CANCELLED' && order.status !== 'DELIVERED')
    await changeStatus(tx, order, 'CANCELLED', payment.provider, 'To‘lov qaytarildi');
  return updated;
}
