import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Order, Payment } from '@/generated/prisma/client';
import type { Localized } from '@/lib/locale';
import { audit } from '../audit';
import { db } from '../db';
import { env } from '../env';
import { awaitsPayment, cancelPayment, findPayment, orderIdByNumber, performPayment, withOrder } from './ledger';

const tiyin = (amount: bigint) => Number(amount) * 100;

/** Payme qoidasi: yaratilgan tranzaksiya 12 soatda bajarilmasa, bekor bo'ladi (sabab 4). */
const TRANSACTION_TTL_MS = 12 * 60 * 60 * 1000;
const TIMEOUT_REASON = 4;
const STATE = { CREATED: 1, PERFORMED: 2, CANCELLED: -1, REFUNDED: -2 } as const;

class PaymeError extends Error {
  constructor(
    readonly code: number,
    readonly text: Localized,
    readonly data?: string,
  ) {
    super(text.en);
  }
}
const text = (uz: string, ru: string, en: string) => ({ uz, ru, en });
const errors = {
  auth: () => new PaymeError(-32504, text('Ruxsat yo‘q', 'Недостаточно привилегий', 'Insufficient privileges')),
  request: () => new PaymeError(-32600, text('So‘rov noto‘g‘ri', 'Неверный запрос', 'Invalid request')),
  method: (name: string) => new PaymeError(-32601, text('Metod topilmadi', 'Метод не найден', 'Method not found'), name),
  amount: () => new PaymeError(-31001, text('Summa noto‘g‘ri', 'Неверная сумма', 'Invalid amount')),
  transaction: () => new PaymeError(-31003, text('Tranzaksiya topilmadi', 'Транзакция не найдена', 'Transaction not found')),
  cannotCancel: () =>
    new PaymeError(
      -31007,
      text(
        'Buyurtma topshirilgan, bekor qilib bo‘lmaydi',
        'Заказ выполнен, отмена невозможна',
        'The order is complete and cannot be cancelled',
      ),
    ),
  cannotPerform: () =>
    new PaymeError(-31008, text('Amalni bajarib bo‘lmaydi', 'Невозможно выполнить операцию', 'Unable to perform the operation')),
  order: () => new PaymeError(-31050, text('Buyurtma topilmadi', 'Заказ не найден', 'Order not found'), 'order_id'),
  unpayable: () =>
    new PaymeError(-31051, text('Buyurtma to‘lov kutmayapti', 'Заказ не ожидает оплаты', 'The order is not awaiting payment'), 'order_id'),
  busy: () =>
    new PaymeError(
      -31052,
      text(
        'Buyurtma uchun boshqa to‘lov boshlangan',
        'Для заказа уже начата другая оплата',
        'Another payment for this order is in progress',
      ),
      'order_id',
    ),
};

const id = z.string().min(1).max(64);
const time = z.number().int().positive();
const account = z.looseObject({ order_id: z.unknown() });
const PARAMS = {
  check: z.looseObject({ amount: z.number(), account }),
  create: z.looseObject({ id, time, amount: z.number(), account }),
  byId: z.looseObject({ id }),
  cancel: z.looseObject({ id, reason: z.number().int().nullish() }),
  statement: z.looseObject({ from: time, to: time }),
};
const requestSchema = z.looseObject({
  id: z.union([z.number(), z.string()]).nullish(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).default({}),
});

const ms = (date: Date | null) => date?.getTime() ?? 0;
const state = (payment: Payment) => STATE[payment.status];
const expired = (payment: Payment) => Date.now() - ms(payment.createdAt) > TRANSACTION_TTL_MS;

function parse<T extends z.ZodType>(schema: T, raw: unknown): z.output<T> {
  const result = schema.safeParse(raw);
  if (!result.success) throw errors.request();
  return result.data;
}
function assertPayable(order: Order, amount: number) {
  const accepted = order.paymentMethod === 'PAYME' || order.paymentMethod === 'CARD';
  if (!accepted || !awaitsPayment(order)) throw errors.unpayable();
  if (amount !== tiyin(order.total)) throw errors.amount();
}
function fail(id: number | string | null, { code, text: message, data }: PaymeError) {
  return { jsonrpc: '2.0', id, error: { code, message, ...(data && { data }) } };
}

/** Payme Merchant API (JSON-RPC 2.0). Javob har doim HTTP 200, xato esa `error` maydonida. */
export async function handlePayme(authorization: string | null, body: unknown): Promise<object> {
  const parsed = requestSchema.safeParse(body);
  const requestId = parsed.data?.id ?? null;
  if (!authorized(authorization)) return fail(requestId, errors.auth());
  if (!parsed.success) return fail(requestId, errors.request());
  const { method, params } = parsed.data;
  try {
    const result = await call(method, params);
    await audit(null, `payme.${method}`.slice(0, 60), 'Payment', typeof params.id === 'string' ? params.id.slice(0, 64) : null);
    return { jsonrpc: '2.0', id: requestId, result };
  } catch (error) {
    if (error instanceof PaymeError) return fail(requestId, error);
    throw error;
  }
}

function authorized(header: string | null): boolean {
  const encoded = /^Basic (\S+)$/i.exec(header ?? '')?.[1];
  if (!encoded || !env.payme) return false;
  const received = Buffer.from(encoded, 'base64');
  const expected = Buffer.from(`Paycom:${env.payme.key}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

async function call(method: string, raw: unknown): Promise<object> {
  switch (method) {
    case 'CheckPerformTransaction': {
      const params = parse(PARAMS.check, raw);
      const orderId = await orderIdByNumber(params.account.order_id);
      if (!orderId) throw errors.order();
      return withOrder('PAYME', orderId, '', ({ order }) => {
        assertPayable(order, params.amount);
        return Promise.resolve({ allow: true });
      });
    }
    case 'CreateTransaction':
      return create(parse(PARAMS.create, raw));
    case 'PerformTransaction':
      return perform(parse(PARAMS.byId, raw).id);
    case 'CancelTransaction': {
      const params = parse(PARAMS.cancel, raw);
      return cancel(params.id, params.reason ?? null);
    }
    case 'CheckTransaction': {
      const payment = await findPayment('PAYME', parse(PARAMS.byId, raw).id);
      if (!payment) throw errors.transaction();
      return times(payment);
    }
    case 'GetStatement': {
      const { from, to } = parse(PARAMS.statement, raw);
      const rows = await db.payment.findMany({
        where: { provider: 'PAYME', sandbox: false, providerCreatedAt: { gte: new Date(from), lte: new Date(to) } },
        orderBy: { providerCreatedAt: 'asc' },
        include: { order: { select: { number: true } } },
      });
      return {
        transactions: rows.map((payment) => ({
          id: payment.providerTransactionId,
          time: ms(payment.providerCreatedAt),
          amount: tiyin(payment.amount),
          account: { order_id: payment.order.number },
          ...times(payment),
        })),
      };
    }
    default:
      throw errors.method(method);
  }
}

async function create(params: z.output<(typeof PARAMS)['create']>) {
  const known = await findPayment('PAYME', params.id);
  const orderId = known?.orderId ?? (await orderIdByNumber(params.account.order_id));
  if (!orderId) throw errors.order();
  const payment = await withOrder('PAYME', orderId, params.id, async (context) => {
    const { tx, order, payment: found } = context;
    if (found) {
      if (found.status !== 'CREATED') return null;
      if (!expired(found)) return found;
      await cancelPayment(context, found, TIMEOUT_REASON);
      return null;
    }
    assertPayable(order, params.amount);
    if (Date.now() - params.time > TRANSACTION_TTL_MS) return null;
    if (await tx.payment.count({ where: { orderId, status: 'CREATED' } })) throw errors.busy();
    return tx.payment.create({
      data: {
        orderId,
        provider: 'PAYME',
        providerTransactionId: params.id,
        amount: order.total,
        providerCreatedAt: new Date(params.time),
        payload: params as object,
      },
    });
  });
  if (!payment) throw errors.cannotPerform();
  return { create_time: ms(payment.createdAt), transaction: payment.id, state: state(payment) };
}

async function perform(transactionId: string) {
  const known = await findPayment('PAYME', transactionId);
  if (!known) throw errors.transaction();
  const payment = await withOrder('PAYME', known.orderId, transactionId, async (context) => {
    const found = context.payment!;
    if (found.status === 'PERFORMED') return found;
    if (found.status !== 'CREATED') return null;
    // 30 daqiqalik muddat o'tib buyurtma bekor bo'lgan: pul yechilmaydi.
    if (expired(found) || !awaitsPayment(context.order)) {
      await cancelPayment(context, found, TIMEOUT_REASON);
      return null;
    }
    return performPayment(context, found);
  });
  if (!payment) throw errors.cannotPerform();
  return {
    transaction: payment.id,
    perform_time: ms(payment.performedAt),
    state: state(payment),
  };
}

async function cancel(transactionId: string, reason: number | null) {
  const known = await findPayment('PAYME', transactionId);
  if (!known) throw errors.transaction();
  const payment = await withOrder('PAYME', known.orderId, transactionId, async (context) => {
    const found = context.payment!;
    if (found.status === 'CANCELLED' || found.status === 'REFUNDED') return found;
    if (found.status === 'PERFORMED' && context.order.status === 'DELIVERED') {
      throw errors.cannotCancel();
    }
    return cancelPayment(context, found, reason);
  });
  return { transaction: payment.id, cancel_time: ms(payment.cancelledAt), state: state(payment) };
}

function times(payment: Payment) {
  return {
    create_time: ms(payment.createdAt),
    perform_time: ms(payment.performedAt),
    cancel_time: ms(payment.cancelledAt),
    transaction: payment.id,
    state: state(payment),
    reason: payment.cancelReason,
  };
}
