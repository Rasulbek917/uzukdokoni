'use client';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { Grid2x2, Grid3x3, SlidersHorizontal, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { CardSkeleton, ProductCard } from '@/components/product/product-card';
import { Breadcrumbs, Empty } from '@/components/ui/bits';
import { Dialog } from '@/components/ui/dialog';
import { useErrorText } from '@/hooks/use-shop';
import { Link, usePathname } from '@/i18n/routing';
import { api } from '@/lib/api';
import { activeCount, EMPTY_FILTER, filterToParams, parseFilter, SORTS, type CatalogFilter, type Sort } from '@/lib/catalog';
import { cn } from '@/lib/cn';
import { EASE } from '@/lib/motion';
import type { ProductCard as Card } from '@/lib/types';
import type { Facets } from '@/server/catalog';
import { Filters, useChips } from './filters';

interface Page {
  total: number;
  pages: number;
  products: Card[];
}

/** Birinchi sahifa serverda chiziladi; keyingi filtrlar sahifani qayta yuklamasdan, URL bilan birga o'zgaradi. */
export function CatalogView({ facets, initial, initialQuery }: { facets: Facets; initial: Page; initialQuery: string }) {
  const t = useTranslations('catalog');
  const nav = useTranslations('nav');
  const errors = useTranslations('errors');
  const errorText = useErrorText();
  const locale = useLocale();
  const pathname = usePathname();
  const search = useSearchParams();
  const filter = useMemo(() => parseFilter(new URLSearchParams(search)), [search]);
  const [drawer, setDrawer] = useState(false);
  const [dense, setDense] = useState(false);

  const base = filterToParams({ ...filter, page: 1 }).toString();
  const { data, error, isFetching, isFetchingNextPage, hasNextPage, fetchNextPage, isPlaceholderData, refetch } = useInfiniteQuery({
    queryKey: ['catalog', locale, base],
    queryFn: ({ pageParam, signal }) => api<Page>(`/api/catalog?locale=${locale}&${base}${pageParam > 1 ? `&page=${pageParam}` : ''}`, { signal }),
    initialPageParam: filter.page,
    getNextPageParam: (last, _all, page) => (page < last.pages ? page + 1 : undefined),
    initialData: base === initialQuery ? { pages: [initial], pageParams: [filter.page] } : undefined,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const products = data?.pages.flatMap((page) => page.products) ?? [];
  const total = data?.pages[0]?.total ?? 0;

  const change = (patch: Partial<CatalogFilter>) => {
    const query = filterToParams({ ...filter, page: 1, ...patch }).toString();
    const path = window.location.pathname;
    window.history.pushState(null, '', query ? `${path}?${query}` : path);
  };
  const clear = () => change({ ...EMPTY_FILTER, sort: filter.sort, q: filter.q });
  const chips = useChips(filter, facets, change);
  const count = activeCount(filter);

  const only = (key: 'category' | 'collection') => (filter[key].length === 1 ? facets[key === 'category' ? 'categories' : 'collections'].find((o) => o.value === filter[key][0]) : undefined);
  const single = count === 1 ? (only('category') ?? only('collection')) : undefined;
  const flag = count === 1 && (filter.isNew ? 'titleNew' : filter.sale ? 'titleSale' : filter.bestseller ? 'titleBest' : null);
  const title = filter.q ? t('titleSearch', { q: filter.q }) : (single?.label ?? (flag ? t(flag) : t('title')));
  const crumbs = [{ label: nav('catalog'), href: '/catalog' }, ...(title !== t('title') ? [{ label: title }] : [])];
  const filters = <Filters filter={filter} facets={facets} change={change} />;
  const columns = dense ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1 xs:grid-cols-2 md:grid-cols-2 xl:grid-cols-3';

  return (
    <div className="shell pt-5 md:pt-8">
      <Breadcrumbs items={crumbs} />
      <div className="mt-5 mb-7 md:mt-7 md:mb-10">
        <h1 className="text-[2.5rem] md:text-[3.5rem]">{title}</h1>
        <p className="mt-2.5 max-w-[60ch] text-muted">{single?.description || t('lead')}</p>
      </div>

      <div className="sticky top-16 z-20 -mx-5 flex items-center justify-between gap-3 border-y border-line bg-white px-5 py-2 md:-mx-10 md:px-10 lg:static lg:mx-0 lg:border-t-0 lg:px-0">
        <button type="button" onClick={() => setDrawer(true)} className="flex h-11 items-center gap-2.5 text-sm font-semibold lg:hidden">
          <SlidersHorizontal size={17} strokeWidth={1.5} />{count ? t('filtersActive', { count }) : t('filters')}
        </button>
        <p aria-live="polite" className="text-sm text-muted max-lg:hidden">{t('count', { count: total })}</p>
        <div className="flex items-center gap-2">
          <div role="group" className="hidden md:flex">
            <button type="button" onClick={() => setDense(false)} aria-pressed={!dense} aria-label={t('gridLarge')} title={t('gridLarge')} className={cn('icon-btn', dense && 'text-muted')}><Grid2x2 size={18} strokeWidth={1.4} /></button>
            <button type="button" onClick={() => setDense(true)} aria-pressed={dense} aria-label={t('gridSmall')} title={t('gridSmall')} className={cn('icon-btn', !dense && 'text-muted')}><Grid3x3 size={18} strokeWidth={1.4} /></button>
          </div>
          <label>
            <span className="sr-only">{t('sort')}</span>
            <select value={filter.sort} onChange={(event) => change({ sort: event.target.value as Sort })} className="field min-h-11 max-w-52 border-transparent py-1.5 text-sm font-medium">
              {SORTS.map((sort) => <option key={sort} value={sort}>{t(`sort_${sort}`)}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="mt-6 grid gap-12 lg:grid-cols-[250px_minmax(0,1fr)] 2xl:grid-cols-[280px_minmax(0,1fr)]">
        <aside aria-label={t('filters')} className="max-lg:hidden">{filters}</aside>
        <div className="min-w-0">
          <AnimatePresence initial={false}>
            {chips.length > 0 && (
              <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mb-6 flex flex-wrap items-center gap-2">
                <AnimatePresence initial={false} mode="popLayout">
                  {chips.map((chip) => (
                    <motion.li key={chip.key} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.22, ease: EASE }}>
                      <button type="button" onClick={chip.remove} aria-label={t('remove', { label: chip.label })} className="flex h-9 items-center gap-2 bg-ivory px-3 text-[0.8125rem] transition-colors hover:bg-line">
                        {chip.label}<X size={13} strokeWidth={1.6} />
                      </button>
                    </motion.li>
                  ))}
                  <motion.li key="clear" layout transition={{ duration: 0.22, ease: EASE }}><button type="button" onClick={clear} className="link-line ml-2 h-9 text-[0.8125rem] font-semibold">{t('clearAll')}</button></motion.li>
                </AnimatePresence>
              </motion.ul>
            )}
          </AnimatePresence>

          {error && !products.length ? (
            <Empty title={errorText(error)}><button type="button" className="btn btn-line" onClick={() => void refetch()}>{errors('retry')}</button></Empty>
          ) : !data ? (
            <ul className={cn('grid gap-x-3 gap-y-9 md:gap-x-6 md:gap-y-12', columns)}>{Array.from({ length: 9 }, (_, i) => <li key={i}><CardSkeleton /></li>)}</ul>
          ) : !products.length ? (
            <Empty title={t('emptyTitle')} text={t('emptyText')}>
              <button type="button" onClick={() => change({ ...EMPTY_FILTER })} className="btn btn-solid">{t('clearAll')}</button>
              <Link href="/custom-ring" className="btn btn-line">{nav('custom')}</Link>
            </Empty>
          ) : (
            <>
              <ul data-testid="catalog-grid" aria-busy={isFetching} className={cn('grid gap-x-3 gap-y-9 transition-opacity duration-300 md:gap-x-6 md:gap-y-12', columns, isPlaceholderData && 'opacity-50')}>
                <AnimatePresence initial={false} mode="popLayout">
                  {products.map((product, i) => (
                    <motion.li
                      key={product.id} layout="position"
                      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.18 } }}
                      transition={{ duration: 0.5, ease: EASE, delay: (i % 12) * 0.045, layout: { duration: 0.45, ease: EASE } }}
                    >
                      <ProductCard product={product} prefer={filter.metal} priority={i < 3} sizes={dense ? '(min-width: 1280px) 19vw, (min-width: 768px) 30vw, 50vw' : '(min-width: 1280px) 26vw, (min-width: 340px) 45vw, 100vw'} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
              <div className="mt-14 flex flex-col items-center gap-4">
                <p className="text-sm text-muted tabular-nums">{t('shown', { shown: products.length, total })}</p>
                {hasNextPage && (
                  <Link
                    href={`${pathname}?${filterToParams({ ...filter, page: Number(data.pageParams.at(-1) ?? 1) + 1 })}`} rel="next" prefetch={false}
                    onClick={(event) => {
                      event.preventDefault();
                      if (!isFetchingNextPage) void fetchNextPage();
                    }}
                    className={cn('btn btn-line min-w-56', isFetchingNextPage && 'opacity-60')}
                  >
                    {t('loadMore')}
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <Dialog open={drawer} onClose={() => setDrawer(false)} side="bottom" title={t('filters')} className="h-[92dvh]">
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-6">{filters}</div>
        <div className="flex shrink-0 gap-3 border-t border-line px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button type="button" className="btn btn-line flex-1" onClick={clear} disabled={!count}>{t('clear')}</button>
          <button type="button" className="btn btn-solid flex-[2]" onClick={() => setDrawer(false)}>{t('show', { count: total })}</button>
        </div>
      </Dialog>
    </div>
  );
}
