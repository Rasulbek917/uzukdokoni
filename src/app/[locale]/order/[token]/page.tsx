import type { Metadata } from 'next';
import { Check } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { formatDate, type Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import type { OrderStatusId } from '@/lib/order';
import { formatPhone } from '@/lib/phone';
import { getOrderByToken } from '@/server/order-view';
import { paymentOptions, paymentUrl } from '@/server/payments';
import { currentUser } from '@/server/session';

type Props = { params: Promise<{ locale: Locale; token: string }>; searchParams: Promise<{ new?: string }> };
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false }, referrer: 'no-referrer' };

const STEPS: OrderStatusId[] = ['NEW', 'CONFIRMED', 'PREPARING', 'READY', 'SHIPPING', 'DELIVERED'];

export default async function OrderPage({ params, searchParams }: Props) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const order = await getOrderByToken(token, locale);
  if (!order) notFound();
  const [t, checkout, cart, user, { new: fresh }] = await Promise.all([getTranslations('order'), getTranslations('checkout'), getTranslations('cart'), currentUser(), searchParams]);
  const price = (value: number) => formatPrice(value, locale);
  const steps = STEPS.filter((step) => step !== 'SHIPPING' || order.delivery !== 'PICKUP');
  const now = steps.indexOf(order.status);
  const cancelled = order.status === 'CANCELLED';
  const usable = paymentOptions().some((o) => o.id === order.payment && o.mode !== 'offline');
  const pay = usable && !cancelled && order.paymentStatus === 'PENDING' ? paymentUrl(order.payment, { number: order.number, accessToken: order.token, total: order.rawTotal }, locale) : null;
  const at = (status: OrderStatusId) => order.history.findLast((h) => h.status === status)?.at;

  return (
    <div className="shell pt-10 md:pt-16">
      <header className="max-w-3xl">
        <p className="text-sm text-gold-dark tabular-nums">{t('number', { number: order.number })}, {formatDate(order.createdAt, locale)}</p>
        <h1 className="mt-2 text-[2.5rem] md:text-[3.75rem]">{fresh ? t('thanks') : t(`s_${order.status}`)}</h1>
        {fresh && <p className="mt-4 max-w-[62ch] text-muted md:text-base">{t('thanksText', { phone: formatPhone(order.phone) })}</p>}
      </header>

      {!cancelled && (
        <ol aria-label={t('status')} className="mt-10 grid gap-0 md:mt-14 md:grid-flow-col md:auto-cols-fr">
          {steps.map((step, index) => {
            const done = index <= now;
            const time = at(step);
            return (
              <li key={step} aria-current={index === now ? 'step' : undefined} className="relative flex gap-4 pb-6 last:pb-0 md:block md:pb-0">
                {index < steps.length - 1 && <span aria-hidden className={cn('absolute top-7 bottom-0 left-3.5 w-px md:top-3.5 md:right-0 md:bottom-auto md:left-7 md:h-px md:w-auto', index < now ? 'bg-gold-dark' : 'bg-line-strong')} />}
                <span className={cn('relative grid h-7 w-7 shrink-0 place-items-center rounded-full border', done ? 'border-gold-dark bg-gold-dark text-white' : 'border-line-strong bg-white')}>{done && <Check size={14} aria-hidden />}</span>
                <div className="md:mt-3 md:pr-3">
                  <p className={cn('text-sm', index === now ? 'font-semibold' : !done && 'text-muted')}>{t(`s_${step}`)}</p>
                  {done && time && <p className="text-xs text-muted tabular-nums">{formatDate(time, locale, true)}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-12 grid items-start gap-x-16 gap-y-12 md:mt-16 lg:grid-cols-[minmax(0,1fr)_400px]">
        <section>
          <h2 className="text-[1.75rem]">{t('items')}</h2>
          <ul className="mt-4 border-t border-line">
            {order.items.map((item) => (
              <li key={item.id} className="flex gap-5 border-b border-line py-5">
                <div className="relative h-24 w-24 shrink-0 overflow-hidden bg-cream">{item.image && <Image src={item.image} alt="" fill sizes="160px" className="object-cover" unoptimized={item.production !== null} />}</div>
                <div className="min-w-0 flex-1">
                  {item.slug ? <Link href={`/product/${item.slug}`} className="font-medium hover:text-gold-dark">{item.name}</Link> : <p className="font-medium">{item.name}</p>}
                  <p className="mt-1 text-sm text-muted">{item.details}</p>
                  {item.production && <p className="mt-2 text-sm"><span className="text-muted">{t('production')}:</span> <span className="text-gold-dark">{t(`p_${item.production}`)}</span></p>}
                  <p className="mt-2 flex justify-between text-sm tabular-nums"><span className="text-muted">{item.quantity} ×</span><span className="font-semibold">{price(item.price * item.quantity)}</span></p>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <aside className="bg-cream p-5 max-lg:-mx-5 md:p-8">
          <dl className="space-y-4 text-sm">
            <div><dt className="text-muted">{t('recipient')}</dt><dd className="mt-0.5">{order.customerName}, <span className="whitespace-nowrap tabular-nums">{formatPhone(order.phone)}</span></dd></div>
            <div><dt className="text-muted">{order.oneClick ? checkout('delivery') : checkout(order.delivery)}</dt><dd className="mt-0.5">{order.address || t('pending')}</dd></div>
            <div>
              <dt className="text-muted">{t('payment')}</dt>
              <dd className="mt-0.5">{order.oneClick ? t('pending') : <>{checkout(order.payment)}<span className={cn('block', order.paymentStatus === 'PAID' ? 'text-success' : 'text-gold-dark')}>{t(`pay_${order.paymentStatus}`)}</span></>}</dd>
            </div>
          </dl>
          <dl className="mt-6 space-y-2 border-t border-line-strong pt-5 text-sm tabular-nums">
            <div className="flex justify-between"><dt className="text-muted">{cart('subtotal')}</dt><dd>{price(order.subtotal)}</dd></div>
            {order.discount > 0 && <div className="flex justify-between text-success"><dt>{cart('discount')}</dt><dd>−{price(order.discount)}</dd></div>}
            {!order.oneClick && <div className="flex justify-between"><dt className="text-muted">{cart('delivery')}</dt><dd>{order.deliveryPrice ? price(order.deliveryPrice) : cart('deliveryFree')}</dd></div>}
            <div className="flex items-baseline justify-between pt-2"><dt className="text-base">{cart('total')}</dt><dd className="text-xl font-semibold">{price(order.total)}</dd></div>
          </dl>
          {pay && <a href={pay} className="btn btn-solid mt-6 w-full">{t('payNow')}</a>}
          {user && <Link href="/account" className="btn btn-line mt-2.5 w-full">{t('toAccount')}</Link>}
          <Link href="/catalog" className="link-line mt-5 inline-block text-sm font-semibold">{cart('continue')}</Link>
        </aside>
      </div>
    </div>
  );
}
