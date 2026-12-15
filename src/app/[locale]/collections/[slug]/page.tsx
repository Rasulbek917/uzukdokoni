import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ProductCard } from '@/components/product/product-card';
import { Breadcrumbs, Empty } from '@/components/ui/bits';
import { Reveal } from '@/components/ui/reveal';
import { Link } from '@/i18n/routing';
import type { Locale } from '@/lib/locale';
import { alternates } from '@/lib/seo';
import { getCards } from '@/server/catalog';
import { getHome } from '@/server/content';

type Props = { params: Promise<{ locale: Locale; slug: string }> };
export const revalidate = 300;
export const generateStaticParams = () => [];

const find = async ({ locale, slug }: { locale: Locale; slug: string }) => (await getHome(locale)).collections.find((c) => c.slug === slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const item = await find(p);
  return item ? { title: item.name, description: item.text.slice(0, 170), alternates: alternates(`/collections/${p.slug}`, p.locale), openGraph: { images: item.image ? [item.image] : [] } } : {};
}

export default async function CollectionPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const item = await find({ locale, slug });
  if (!item) notFound();
  const [t, products] = await Promise.all([getTranslations(), getCards(locale, { collection: { slug } }, 'popular', 60)]);
  return (
    <>
      <section className="bg-cream">
        <div className="shell grid items-center gap-x-14 gap-y-8 py-6 md:grid-cols-2 md:py-10">
          <div className="max-md:order-2">
            <Breadcrumbs items={[{ label: t('nav.collections'), href: '/collections' }, { label: item.name }]} />
            <h1 className="mt-6 text-[3rem] md:mt-10 md:text-[5rem]">{item.name}</h1>
            <p className="mt-2 font-display text-2xl text-gold-dark">{item.tagline}</p>
            <p className="mt-5 max-w-[50ch] text-muted md:text-base">{item.text}</p>
          </div>
          {item.image && <div className="relative aspect-[4/3] overflow-hidden max-md:-mx-5 max-md:-mt-6 md:aspect-[5/4]"><Image src={item.image} alt="" fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" /></div>}
        </div>
      </section>
      <section className="shell mt-12 md:mt-20">
        <h2 className="sr-only">{t('catalog.title')}</h2>
        {products.length ? (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-9 md:grid-cols-3 md:gap-x-6 md:gap-y-14 lg:grid-cols-4">
            {products.map((product, index) => <Reveal as="li" key={product.id} index={index % 4}><ProductCard product={product} /></Reveal>)}
          </ul>
        ) : (
          <Empty title={t('catalog.emptyTitle')}><Link href="/catalog" className="btn btn-line">{t('nav.allRings')}</Link></Empty>
        )}
      </section>
    </>
  );
}
