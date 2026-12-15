'use client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { Empty } from '@/components/ui/bits';
import { PageHead } from '@/components/ui/page-head';
import { useHydrated, useMe } from '@/hooks/use-shop';
import { Link } from '@/i18n/routing';
import { api } from '@/lib/api';
import { EASE } from '@/lib/motion';
import type { ProductCard as Card } from '@/lib/types';
import { useShop, useUi } from '@/store/shop';
import { CardSkeleton, ProductCard } from './product-card';

export function WishlistView() {
  const t = useTranslations('wishlist');
  const cart = useTranslations('cart');
  const errors = useTranslations('errors');
  const locale = useLocale();
  const hydrated = useHydrated();
  const ids = useShop((s) => s.wishlist);
  const quickView = useUi((s) => s.showQuickView);
  const { data: me } = useMe();
  const { data, isError, refetch } = useQuery({
    queryKey: ['wishlist', locale, ids],
    queryFn: () => api<Card[]>(`/api/products?locale=${locale}&ids=${ids.join(',')}`),
    enabled: hydrated && ids.length > 0,
    placeholderData: keepPreviousData,
  });
  const products = data?.filter((p) => ids.includes(p.id));
  const empty = hydrated && (!ids.length || products?.length === 0);
  return (
    <>
      <PageHead title={t('title')} lead={me && !me.user && !empty ? t('guest') : undefined} />
      <section className="shell">
        {empty ? (
          <Empty title={t('empty')} text={t('emptyText')}><Link href="/catalog" className="btn btn-solid">{cart('toCatalog')}</Link></Empty>
        ) : isError ? (
          <Empty title={errors('network')}><button type="button" onClick={() => void refetch()} className="btn btn-line">{errors('retry')}</button></Empty>
        ) : (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-9 md:grid-cols-3 md:gap-x-6 md:gap-y-14 lg:grid-cols-4">
            {!products ? [0, 1, 2, 3].map((i) => <li key={i}><CardSkeleton /></li>) : (
              <AnimatePresence mode="popLayout" initial={false}>
                {products.map((product) => (
                  <motion.li key={product.id} layout exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.35, ease: EASE }} className="flex flex-col">
                    <ProductCard product={product} />
                    <button type="button" onClick={() => quickView(product.slug)} disabled={!product.inStock} className="btn btn-line btn-sm mt-4 w-full">{t('toCart')}</button>
                  </motion.li>
                ))}
              </AnimatePresence>
            )}
          </ul>
        )}
      </section>
    </>
  );
}
