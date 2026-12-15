import 'server-only';
import type { Locale } from '@/lib/locale';
import type { PaymentMethodId } from '@/lib/order';
import type { PaymentOption } from '@/lib/types';
import { env } from '../env';

interface PayableOrder {
  number: string;
  accessToken: string;
  total: bigint;
}

/** Yangi provayder qo'shish: shu interfeysni bajaradigan obyektni `adapters` ga yozing va webhook yo'lini oching. */
interface PaymentAdapter {
  configured: boolean;
  url(order: PayableOrder, locale: Locale, returnUrl: string): string;
}

const click: PaymentAdapter = {
  configured: env.click !== null,
  url(order, _locale, returnUrl) {
    const query = new URLSearchParams({
      service_id: env.click!.serviceId,
      merchant_id: env.click!.merchantId,
      amount: String(order.total),
      transaction_param: order.number,
      return_url: returnUrl,
    });
    return `https://my.click.uz/services/pay?${query}`;
  },
};
const payme: PaymentAdapter = {
  configured: env.payme !== null,
  url(order, locale, returnUrl) {
    const params = `m=${env.payme!.merchantId};ac.order_id=${order.number};a=${order.total * 100n};l=${locale};c=${returnUrl}`;
    return `https://${env.payme!.test ? 'test' : 'checkout'}.paycom.uz/${Buffer.from(params).toString('base64')}`;
  },
};
const adapters: Record<Exclude<PaymentMethodId, 'CASH'>, PaymentAdapter | null> = {
  CLICK: click,
  PAYME: payme,
  // Uzum hujjatlari faqat shartnoma bilan beriladi: adapter kelguncha sinov rejimida
  UZUM: null,
  // Uzcard/Humo kartalari Payme'ning rasmiy sahifasida kiritiladi, karta raqami bizning serverga kelmaydi
  CARD: payme,
};

export function paymentOptions(): PaymentOption[] {
  const online = (Object.keys(adapters) as (keyof typeof adapters)[]).flatMap((id): PaymentOption[] => {
    if (adapters[id]?.configured) return [{ id, mode: 'live' }];
    return env.sandboxPayments ? [{ id, mode: 'sandbox' }] : [];
  });
  return [{ id: 'CASH', mode: 'offline' }, ...online];
}

export function paymentUrl(method: PaymentMethodId, order: PayableOrder, locale: Locale): string | null {
  if (method === 'CASH') return null;
  const prefix = locale === 'uz' ? '' : `/${locale}`;
  const adapter = adapters[method];
  if (adapter?.configured) return adapter.url(order, locale, `${env.siteUrl}${prefix}/order/${order.accessToken}`);
  return env.sandboxPayments ? `${prefix}/pay/${order.accessToken}` : null;
}
