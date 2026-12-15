import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { ORDER_STATUSES, PRODUCTION_STATUSES } from '@/lib/order';
import { refreshSite } from '@/server/admin';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { changeStatus, lockOrder } from '@/server/orders';
import { requireStaff } from '@/server/session';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('status'), status: z.enum(ORDER_STATUSES), note: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal('note'), managerNote: z.string().trim().max(2000) }),
  z.object({ action: z.literal('cashPaid') }),
  z.object({ action: z.literal('refunded') }),
  z.object({ action: z.literal('production'), customId: z.string().max(40), production: z.enum(PRODUCTION_STATUSES), managerNote: z.string().trim().max(1000) }),
]);

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  const user = await requireStaff('MANAGER');
  const input = await body(request, schema);
  await db.$transaction(
    async (tx) => {
      const order = await lockOrder(tx, id);
      switch (input.action) {
        case 'status':
          await changeStatus(tx, order, input.status, user.name ?? user.email, input.note);
          break;
        case 'note':
          await tx.order.update({ where: { id }, data: { managerNote: input.managerNote || null } });
          break;
        case 'cashPaid':
          // Onlayn to'lovni faqat to'lov tizimi tasdiqlaydi: qo'lda «to'landi» qilib bo'lmaydi
          if (order.paymentMethod !== 'CASH' || order.paymentStatus !== 'PENDING' || order.status === 'CANCELLED') throw new ApiError('cashOnly', 409);
          await tx.order.update({ where: { id }, data: { paymentStatus: 'PAID' } });
          break;
        case 'refunded':
          if (order.paymentStatus !== 'PAID') throw new ApiError('notPaid', 409);
          await tx.order.update({ where: { id }, data: { paymentStatus: 'REFUNDED' } });
          break;
        case 'production': {
          const { count } = await tx.customRingOrder.updateMany({ where: { id: input.customId, orderId: id }, data: { production: input.production, managerNote: input.managerNote || null } });
          if (!count) throw new ApiError('notFound', 404);
        }
      }
      await audit(user.id, input.action, 'orders', id, input, tx);
    },
    { timeout: 20_000 },
  );
  if (input.action === 'status' && input.status === 'CANCELLED') refreshSite();
});
