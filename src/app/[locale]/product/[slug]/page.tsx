import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { cache, type ReactNode } from 'react';
import { ProductRow, PersonalRow } from '@/components/product/product-row';
import { ProductView } from '@/components/product/product-view';
import { Reviews } from '@/components/product/reviews';
import { Link } from '@/i18n/routing';
import type { Locale } from '@/lib/locale';
import { pick } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { alternates, jsonLd, localePath, siteUrl } from '@/lib/seo';
import { getCards, getProduct, sameKind } from '@/server/catalog';
import { getSettings } from '@/server/settings';

type Props = { params: Promise<{ locale: Locale; slug: string }> };

// Sahifalar birinchi so'rovda yasaladi va keshda qoladi
export const revalidate = 300;
export const generateStaticParams = () => [];
const load = cache(getProduct);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await load(slug, locale);
  if (!product) return {};
  return {
    title: product.seoTitle, description: product.seoDescription.slice(0, 170), alternates: alternates(`/product/${slug}`, locale),
    openGraph: { title: product.seoTitle, description: product.seoDescription.slice(0, 170), images: product.image ? [product.image] : [] },
  };
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const product = await load(slug, locale);
  if (!product) notFound();
  const [t, settings, sameCollection] = await Promise.all([
    getTranslations('product'),
    getSettings(),
    getCards(locale, { id: { not: product.id }, AND: [sameKind(product.kind)], ...(product.kind === 'ring' && { OR: [...(product.collection ? [{ collection: { slug: product.collection.slug } }] : []), ...(product.stone ? [{ gemstone: { code: product.stone.code } }] : [{ gemstoneId: null }])] }) }),
  ]);
  const { delivery } = settings;
  const price = (value: number) => formatPrice(value, locale);
  const url = `${siteUrl}${localePath(`/product/${slug}`, locale)}`;
  return (
    <>
      <ProductView key={product.id} product={product} />
      <div className="mt-16 flex flex-col gap-20 md:mt-24 md:gap-28">
        <div className="shell grid gap-x-16 gap-y-12 lg:grid-cols-[7fr_5fr]">
          <section>
            <h2 className="text-[2rem] md:text-[2.5rem]">{t(`about_${product.kind}`)}</h2>
            <div className="prose-lux mt-5 md:text-base">{product.description.split('\n\n').map((part) => <p key={part}>{part}</p>)}</div>
          </section>
          <div>
            <Fold title={t('delivery')} open>
              <p>{t('deliveryText', { courier: pick(delivery.courierDays, locale), courierPrice: price(delivery.courierPrice), regional: pick(delivery.regionalDays, locale), regionalPrice: price(delivery.regionalPrice), free: price(delivery.freeFrom) })}</p>
            </Fold>
            <Fold title={t('warranty')}>
              <p>{t('warrantyText')} <Link href="/warranty" className="text-ink underline underline-offset-4 hover:text-gold-dark">{t('warrantyLink')}</Link></p>
            </Fold>
            <Fold title={t('care')}><p>{product.care || t('careText')}</p></Fold>
          </div>
        </div>
        <div className="shell"><Reviews productId={product.id} reviews={product.reviews} /></div>
        <ProductRow title={t(`similar_${product.kind}`)} products={sameCollection} />
        <PersonalRow mode="recent" exclude={product.id} />
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          '@context': 'https://schema.org', '@type': 'Product', name: product.name, description: product.seoDescription, sku: product.sku, url,
          image: product.images.slice(0, 3).map((image) => new URL(image.url, siteUrl).href), brand: { '@type': 'Brand', name: 'ROYAL LUXURY' },
          offers: {
            '@type': 'AggregateOffer', priceCurrency: 'UZS', lowPrice: product.price, highPrice: Math.max(...product.variants.map((v) => v.price)), offerCount: product.variants.length,
            availability: `https://schema.org/${product.inStock ? 'InStock' : 'OutOfStock'}`,
          },
          ...(product.reviewCount > 0 && { aggregateRating: { '@type': 'AggregateRating', ratingValue: product.rating.toFixed(1), reviewCount: product.reviewCount } }),
        })}
      />
    </>
  );
}

function Fold({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group border-b border-line first:border-t">
      <summary className="flex min-h-15 list-none items-center justify-between font-display text-[1.375rem]">
        {title}
        <span aria-hidden className="relative h-3.5 w-3.5 before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-ink after:absolute after:inset-y-0 after:left-1/2 after:w-px after:bg-ink after:transition-transform after:duration-300 group-open:after:scale-y-0" />
      </summary>
      <div className="pb-6 text-muted">{children}</div>
    </details>
  );
}
