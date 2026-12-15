import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHead } from '@/components/ui/page-head';
import { StoreList } from '@/components/ui/store-list';
import type { Locale } from '@/lib/locale';
import { alternates } from '@/lib/seo';
import { getStores } from '@/server/content';

type Props = { params: Promise<{ locale: Locale }> };
export const revalidate = 300;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  return { title: t('nav.stores'), description: t('pages.storesLead'), alternates: alternates('/stores', locale) };
}

export default async function StoresPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, stores] = await Promise.all([getTranslations(), getStores(locale)]);
  return (
    <>
      <PageHead title={t('nav.stores')} lead={t('pages.storesLead')} />
      <div className="shell"><StoreList stores={stores} /></div>
    </>
  );
}
