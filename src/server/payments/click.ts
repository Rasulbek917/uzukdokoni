import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { audit } from '../audit';
import { env } from '../env';
import { awaitsPayment, cancelPayment, findPayment, orderIdByNumber, performPayment, withOrder } from './ledger';

const PREPARE = '0';
const COMPLETE = '1';

const OUTCOMES = {
  ok: [0, 'Success'],
  sign: [-1, 'SIGN CHECK FAILED!'],
  amount: [-2, 'Incorrect parameter amount'],
  action: [-3, 'Action not found'],
  paid: [-4, 'Already paid'],
  order: [-5, 'Order does not exist'],
  transaction: [-6, 'Transaction does not exist'],
  request: [-8, 'Error in request from click'],
  cancelled: [-9, 'Transaction cancelled'],
} as const;

interface Result {
  outcome: keyof typeof OUTCOMES;
  sequence?: number;
}

// Click formani matn qilib yuboradi: imzo aynan kelgan matndan hisoblanadi.
const field = z.union([z.string(), z.number()]).transform(String).pipe(z.string().max(255));
const requestSchema = z.looseObject({
  click_trans_id: field,
  service_id: field,
  merchant_trans_id: field,
  merchant_prepare_id: field.optional(),
  amount: field,
  action: field,
  error: field.optional(),
  sign_time: field,
  sign_string: field,
});
type ClickRequest = z.output<typeof requestSchema>;
export interface ClickSigned {
  click_trans_id: string;
  service_id: string;
  merchant_trans_id: string;
  merchant_prepare_id?: string | undefined;
  amount: string;
  action: string;
  sign_time: string;
}

export function clickSign(request: ClickSigned, secret: string): string {
  const prepareId = request.action === COMPLETE ? (request.merchant_prepare_id ?? '') : '';
  return createHash('md5')
    .update(
      request.click_trans_id +
        request.service_id +
        secret +
        request.merchant_trans_id +
        prepareId +
        request.amount +
        request.action +
        request.sign_time,
    )
    .digest('hex');
}

const sameHex = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a.toLowerCase()), Buffer.from(b.toLowerCase())];
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Click Shop API: Prepare (action=0) va Complete (action=1). */
export async function handleClick(body: unknown): Promise<object> {
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return reply({ outcome: 'request' });
  const request = parsed.data;
  const trusted =
    env.click !== null && request.service_id === env.click.serviceId && sameHex(clickSign(request, env.click.secret), request.sign_string);
  if (!trusted) return reply({ outcome: 'sign' }, request);
  const result =
    request.action === PREPARE
      ? await prepare(request)
      : request.action === COMPLETE
        ? await complete(request)
        : { outcome: 'action' as const };
  await audit(null, `click.${request.action}.${result.outcome}`, 'Payment', request.click_trans_id);
  return reply(result, request);
}

async function prepare(request: ClickRequest): Promise<Result> {
  const orderId = await orderIdByNumber(request.merchant_trans_id);
  if (!orderId) return { outcome: 'order' };
  return withOrder<Result>('CLICK', orderId, request.click_trans_id, async ({ tx, order, payment }) => {
    if (payment && payment.orderId !== orderId) return { outcome: 'request' };
    if (payment?.status === 'PERFORMED' || order.paymentStatus === 'PAID') {
      return { outcome: 'paid' };
    }
    if (order.paymentMethod !== 'CLICK' || !awaitsPayment(order)) {
      return { outcome: 'cancelled' };
    }
    if (Number(request.amount) !== Number(order.total)) return { outcome: 'amount' };
    if (payment) {
      return payment.status === 'CREATED' ? { outcome: 'ok', sequence: payment.sequence } : { outcome: 'cancelled' };
    }
    const payload: Partial<ClickRequest> = { ...request };
    delete payload.sign_string;
    const created = await tx.payment.create({
      data: {
        orderId,
        provider: 'CLICK',
        providerTransactionId: request.click_trans_id,
        amount: order.total,
        providerCreatedAt: new Date(),
        payload: payload as object,
      },
    });
    return { outcome: 'ok', sequence: created.sequence };
  });
}

async function complete(request: ClickRequest): Promise<Result> {
  const orderId = await orderIdByNumber(request.merchant_trans_id);
  if (!orderId) return { outcome: 'order' };
  const known = await findPayment('CLICK', request.click_trans_id);
  if (known?.orderId !== orderId || String(known.sequence) !== request.merchant_prepare_id) {
    return { outcome: 'transaction' };
  }
  return withOrder<Result>('CLICK', orderId, request.click_trans_id, async (context) => {
    const payment = context.payment!;
    const { sequence } = payment;
    if (payment.status === 'PERFORMED') return { outcome: 'paid', sequence };
    if (payment.status !== 'CREATED') return { outcome: 'cancelled', sequence };
    if (Number(request.amount) !== Number(payment.amount)) return { outcome: 'amount', sequence };
    // Click to'lov o'tmaganini manfiy `error` bilan bildiradi. Muddati o'tgan buyurtma ham pul olmaydi.
    const declined = Number(request.error ?? 0) < 0;
    if (declined || !awaitsPayment(context.order)) {
      await cancelPayment(context, payment, declined ? Number(request.error) : null);
      return { outcome: 'cancelled', sequence };
    }
    await performPayment(context, payment);
    return { outcome: 'ok', sequence };
  });
}

function reply({ outcome, sequence }: Result, request?: ClickRequest) {
  const [error, error_note] = OUTCOMES[outcome];
  return {
    ...(request && {
      click_trans_id: Number(request.click_trans_id),
      merchant_trans_id: request.merchant_trans_id,
      [request.action === COMPLETE ? 'merchant_confirm_id' : 'merchant_prepare_id']: sequence ?? null,
    }),
    error,
    error_note,
  };
}
