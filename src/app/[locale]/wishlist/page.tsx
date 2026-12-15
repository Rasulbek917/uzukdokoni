import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PersonalRow } from '@/components/product/product-row';
import { WishlistView } from '@/components/product/wishlist-view';
import type { Locale } from '@/lib/locale';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'wishlist' });
  return { title: t('title'), robots: { index: false } };
}

export default async function WishlistPage({ params }: Props) {
  setRequestLocale((await params).locale);
  return (
    <>
      <WishlistView />
      <div className="mt-16 md:mt-24"><PersonalRow mode="recommended" skipWished /></div>
    </>
  );
}
