import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/*
 * Click va Payme webhook'lari haqiqiy (mahalliy) bazada tekshiriladi. Kalitlar shu yerdagina
 * yasaladi va tashqi serverga hech narsa yuborilmaydi. Baza yopiq bo'lsa test o'tkazib yuboriladi.
 */
if (existsSync('.env')) process.loadEnvFile('.env');
const CLICK = { serviceId: '100', merchantId: '200', secret: String(randomUUID()) };
const PAYME_KEY = randomUUID();
vi.stubEnv('CLICK_SERVICE_ID', CLICK.serviceId);
vi.stubEnv('CLICK_MERCHANT_ID', CLICK.merchantId);
vi.stubEnv('CLICK_SECRET_KEY', CLICK.secret);
vi.stubEnv('PAYME_MERCHANT_ID', 'm');
vi.stubEnv('PAYME_KEY', PAYME_KEY);

const local = /^postgres(ql)?:\/\/[^@]*@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '');
const { db } = await import('@/server/db');
const { clickSign, handleClick } = await import('@/server/payments/click');
const { handlePayme } = await import('@/server/payments/payme');
const ready = local && (await db.$queryRaw`select 1`.then(() => true, () => false));

const made: string[] = [];
const order = async (paymentMethod: 'CLICK' | 'PAYME') => {
  const id = randomUUID();
  made.push(id);
  return db.order.create({ data: { id, number: `T-${id.slice(0, 8)}`, accessToken: id, customerName: 'Test', phone: '+998900000000', deliveryMethod: 'PICKUP', paymentMethod, subtotal: 1_500_000n, total: 1_500_000n } });
};
const paid = async (id: string) => (await db.order.findUniqueOrThrow({ where: { id } })).paymentStatus;

describe.skipIf(!ready)('to‘lov webhook’lari', () => {
  beforeAll(async () => { await db.$connect(); });
  afterAll(async () => {
    await db.order.deleteMany({ where: { id: { in: made } } });
    await db.$disconnect();
  });

  const click = (number: string, action: '0' | '1', trans: string, extra: Record<string, unknown> = {}, secret = CLICK.secret) => {
    const request = { click_trans_id: trans, service_id: CLICK.serviceId, merchant_trans_id: number, amount: '1500000', action, sign_time: '2026-12-14 10:00:00', ...extra };
    return handleClick({ ...request, sign_string: clickSign(request, secret) }) as Promise<{ error: number; merchant_prepare_id?: number }>;
  };

  it('Click: soxta imzo va noto‘g‘ri summa rad etiladi', async () => {
    const { id, number } = await order('CLICK');
    const trans = String(Date.now());
    expect((await click(number, '0', trans, {}, 'begona')).error).toBe(-1);
    expect((await click(number, '0', trans, { amount: '1000' })).error).toBe(-2);
    expect((await click('yo‘q', '0', trans)).error).toBe(-5);
    expect(await paid(id)).toBe('PENDING');
  });

  it('Click: faqat Complete tasdig‘idan keyin to‘langan, takrori pulni ikkilantirmaydi', async () => {
    const { id, number } = await order('CLICK');
    const trans = String(Date.now() + 1);
    const prepare = await click(number, '0', trans);
    expect(prepare.error).toBe(0);
    expect(await paid(id)).toBe('PENDING');
    const merchant_prepare_id = String(prepare.merchant_prepare_id);
    expect((await click(number, '1', trans, { merchant_prepare_id, error: '0' })).error).toBe(0);
    expect(await paid(id)).toBe('PAID');
    expect((await click(number, '1', trans, { merchant_prepare_id, error: '0' })).error).toBe(-4);
    expect(await db.payment.count({ where: { orderId: id, status: 'PERFORMED' } })).toBe(1);
  });

  it('Click: to‘lov o‘tmasa buyurtma to‘lanmagan qoladi', async () => {
    const { id, number } = await order('CLICK');
    const trans = String(Date.now() + 2);
    const prepare = await click(number, '0', trans);
    expect((await click(number, '1', trans, { merchant_prepare_id: String(prepare.merchant_prepare_id), error: '-5017' })).error).toBe(-9);
    expect(await paid(id)).toBe('PENDING');
  });

  const auth = `Basic ${Buffer.from(`Paycom:${PAYME_KEY}`).toString('base64')}`;
  const payme = (method: string, params: object, header: string | null = auth) =>
    handlePayme(header, { id: 1, method, params }) as Promise<{ error?: { code: number }; result?: { state?: number; allow?: boolean } }>;

  it('Payme: kalitsiz so‘rov va noto‘g‘ri summa rad etiladi', async () => {
    const { id, number } = await order('PAYME');
    const account = { order_id: number };
    expect((await payme('CheckPerformTransaction', { amount: 150_000_000, account }, null)).error?.code).toBe(-32504);
    expect((await payme('CheckPerformTransaction', { amount: 1, account })).error?.code).toBe(-31001);
    expect((await payme('CheckPerformTransaction', { amount: 150_000_000, account })).result?.allow).toBe(true);
    expect(await paid(id)).toBe('PENDING');
  });

  it('Payme: yaratish, o‘tkazish (takror bilan) va qaytarish', async () => {
    const { id, number } = await order('PAYME');
    const transaction = randomUUID();
    const create = { id: transaction, time: Date.now(), amount: 150_000_000, account: { order_id: number } };
    expect((await payme('CreateTransaction', create)).result?.state).toBe(1);
    expect((await payme('CreateTransaction', create)).result?.state).toBe(1);
    expect((await payme('CreateTransaction', { ...create, id: randomUUID() })).error).toBeDefined();
    expect(await paid(id)).toBe('PENDING');
    expect((await payme('PerformTransaction', { id: transaction })).result?.state).toBe(2);
    expect((await payme('PerformTransaction', { id: transaction })).result?.state).toBe(2);
    expect(await paid(id)).toBe('PAID');
    expect((await payme('CancelTransaction', { id: transaction, reason: 5 })).result?.state).toBe(-2);
    expect(await paid(id)).toBe('REFUNDED');
  });
});
