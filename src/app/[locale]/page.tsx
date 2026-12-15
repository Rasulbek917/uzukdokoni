import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Hero } from '@/components/home/hero';
import { Categories, Collections, ConfiguratorTeaser, Services } from '@/components/home/sections';
import { PersonalRow, ProductRow } from '@/components/product/product-row';
import type { Locale } from '@/lib/locale';
import { alternates, jsonLd, siteUrl } from '@/lib/seo';
import { getCards } from '@/server/catalog';
import { getHome } from '@/server/content';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { alternates: alternates('/', (await params).locale) };
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const [home, best, fresh, sale] = await Promise.all([
    getHome(locale),
    getCards(locale, { isBestseller: true }),
    getCards(locale, { isNew: true }, 'newest'),
    getCards(locale, { discountPct: { gt: 0 } }, 'discount'),
  ]);
  const sections = {
    categories: <Categories items={home.categories} />,
    bestsellers: <ProductRow title={t('bestsellers')} products={best} href="/catalog?best=1" />,
    configurator: <ConfiguratorTeaser models={home.models} />,
    new: <ProductRow title={t('new')} products={fresh} href="/catalog?new=1" />,
    collections: <Collections items={home.collections} />,
    sale: <ProductRow title={t('sale')} products={sale} href="/catalog?sale=1" />,
    recommended: <PersonalRow mode="recommended" />,
    services: <Services />,
    recent: <PersonalRow mode="recent" />,
  };
  return (
    <>
      <Hero banners={home.banners} />
      <div className="mt-12 flex flex-col gap-20 md:mt-16 md:gap-28">
        {home.sections.map((key) => <div key={key} className="contents">{sections[key]}</div>)}
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({ '@context': 'https://schema.org', '@type': 'JewelryStore', name: 'ROYAL LUXURY', url: siteUrl })}
      />
    </>
  );
}
