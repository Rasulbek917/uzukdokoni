import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CheckoutForm } from '@/components/checkout/checkout-form';
import type { Locale } from '@/lib/locale';
import { getStores } from '@/server/content';
import { paymentOptions } from '@/server/payments';
import { getSettings } from '@/server/settings';
import { pick } from '@/lib/locale';

type Props = { params: Promise<{ locale: Locale }> };
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'checkout' });
  return { title: t('title'), robots: { index: false } };
}

export default async function CheckoutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [stores, { delivery }] = await Promise.all([getStores(locale), getSettings()]);
  return (
    <CheckoutForm
      stores={stores.filter((s) => s.pickup)} payments={paymentOptions()}
      days={{ PICKUP: '', COURIER: pick(delivery.courierDays, locale), REGIONAL: pick(delivery.regionalDays, locale) }}
    />
  );
}
