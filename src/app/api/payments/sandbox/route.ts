import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { db } from '@/server/db';
import { env } from '@/server/env';
import { body, route } from '@/server/http';
import { lockOrder } from '@/server/orders';
import { paymentOptions } from '@/server/payments';

const schema = z.object({ token: z.string().max(60), result: z.enum(['success', 'fail']) });

/**
 * Sinov to'lovi: faqat kaliti yo'q usullar uchun. Pul yechilmaydi, shuning uchun buyurtma
 * hech qachon «to'langan» bo'lmaydi — faqat sinov tranzaksiyasi yoziladi.
 */
export const POST = route(async (request) => {
  const { token, result } = await body(request, schema);
  if (!env.sandboxPayments) throw new ApiError('notFound', 404);
  await db.$transaction(async (tx) => {
    const found = await tx.order.findUnique({ where: { accessToken: token }, select: { id: true } });
    if (!found) throw new ApiError('notFound', 404);
    const order = await lockOrder(tx, found.id);
    const sandbox = paymentOptions().some((o) => o.id === order.paymentMethod && o.mode === 'sandbox');
    if (!sandbox || order.status === 'CANCELLED') throw new ApiError('paymentUnavailable', 409);
    const now = new Date();
    await tx.payment.create({
      data: {
        orderId: order.id, provider: order.paymentMethod, providerTransactionId: `sandbox-${randomUUID()}`, amount: order.total, sandbox: true,
        status: result === 'success' ? 'PERFORMED' : 'CANCELLED', performedAt: result === 'success' ? now : null, cancelledAt: result === 'fail' ? now : null,
      },
    });
  });
}, { limit: ['sandbox', 20, 600] });
