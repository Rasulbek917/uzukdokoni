import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SandboxPay } from '@/components/checkout/sandbox-pay';
import type { Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { getOrderByToken } from '@/server/order-view';
import { paymentOptions } from '@/server/payments';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false } };

/** Faqat rasmiy kaliti yo'q to'lov usullari uchun sinov sahifasi. */
export default async function PayPage({ params }: { params: Promise<{ locale: Locale; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const order = await getOrderByToken(token, locale);
  if (!order || !paymentOptions().some((o) => o.id === order.payment && o.mode === 'sandbox')) notFound();
  const [t, names, orderT] = await Promise.all([getTranslations('pay'), getTranslations('checkout'), getTranslations('order')]);
  return (
    <div className="shell flex justify-center py-12 md:py-24">
      <section className="w-full max-w-lg border border-gold p-6 md:p-10">
        <p className="w-fit bg-gold-dark px-2.5 py-1 text-xs font-semibold text-white">{t('badge')}</p>
        <h1 className="mt-5 text-[2.25rem]">{t('title')}</h1>
        <p className="mt-3 text-muted">{t('text', { method: names(order.payment) })}</p>
        <p className="my-7 flex flex-wrap items-baseline justify-between gap-2 border-y border-line py-4"><span className="text-sm text-muted tabular-nums">{orderT('number', { number: order.number })}</span><span className="text-xl font-semibold tabular-nums">{formatPrice(order.total, locale)}</span></p>
        <SandboxPay token={token} />
      </section>
    </div>
  );
}
