'use client';
import { useQuery } from '@tanstack/react-query';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Reveal } from '@/components/ui/reveal';
import { useHydrated } from '@/hooks/use-shop';
import { Link } from '@/i18n/routing';
import { api } from '@/lib/api';
import type { ProductCard as Card } from '@/lib/types';
import { useShop } from '@/store/shop';
import { CardSkeleton, ProductCard } from './product-card';

interface RowProps {
  title: string;
  products: Card[];
  href?: string;
}

/** Surib ko'riladigan qator: 4 / 3 / 2 ta karta. */
export function ProductRow({ title, products, href }: RowProps) {
  const t = useTranslations('home');
  const nav = useTranslations('nav');
  const [ref, carousel] = useEmblaCarousel({ align: 'start', containScroll: 'trimSnaps', slidesToScroll: 'auto', duration: 28 });
  const [edge, setEdge] = useState({ prev: false, next: false });
  useEffect(() => {
    if (!carousel) return;
    const update = () => setEdge({ prev: carousel.canScrollPrev(), next: carousel.canScrollNext() });
    carousel.on('select', update).on('reInit', update);
    update();
  }, [carousel]);
  if (!products.length) return null;
  return (
    <section className="shell">
      <div className="mb-7 flex items-end justify-between gap-6 md:mb-10">
        <h2 className="text-[2rem] md:text-[2.75rem]">{title}</h2>
        <div className="flex shrink-0 items-center gap-3">
          {href && <Link href={href} className="link-line text-[0.8125rem] font-semibold">{t('viewAll')}</Link>}
          {(edge.prev || edge.next) && (
            <div className="-mr-3 hidden md:flex">
              <button type="button" className="icon-btn disabled:opacity-25" disabled={!edge.prev} onClick={() => carousel?.scrollPrev()} aria-label={nav('prev')}><ChevronLeft size={22} strokeWidth={1.3} /></button>
              <button type="button" className="icon-btn disabled:opacity-25" disabled={!edge.next} onClick={() => carousel?.scrollNext()} aria-label={nav('next')}><ChevronRight size={22} strokeWidth={1.3} /></button>
            </div>
          )}
        </div>
      </div>
      <div ref={ref} className="-mx-5 overflow-hidden px-5 md:mx-0 md:px-0">
        <ul className="-ml-3 flex touch-pan-y md:-ml-6">
          {products.map((product, index) => (
            <Reveal as="li" key={product.id} index={index} className="min-w-0 shrink-0 basis-1/2 pl-3 md:basis-1/3 md:pl-6 lg:basis-1/4">
              <ProductCard product={product} />
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Ko'rilgan uzuklarga bog'liq qatorlar brauzerda yuklanadi: sahifaning o'zi hamma uchun bir xil va keshlanadi. */
export function PersonalRow({ mode, exclude, skipWished }: { mode: 'recent' | 'recommended'; exclude?: string; /** Sevimlilar sahifasida bir uzuk ikki marta chiqmasin */ skipWished?: boolean }) {
  const t = useTranslations('home');
  const locale = useLocale();
  const hydrated = useHydrated();
  const recent = useShop((s) => s.recent);
  const wishlist = useShop((s) => s.wishlist);
  const [ids, setIds] = useState<string[] | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  // Ro'yxat sahifa ochilgan paytdagicha qoladi: ko'rish davomida sakramaydi
  if (hydrated && ids === null) {
    setIds(recent.filter((id) => id !== exclude));
    if (skipWished) setHidden(wishlist);
  }
  const enabled = ids !== null && (mode === 'recommended' || ids.length > 0);
  const { data, isPending } = useQuery({
    queryKey: ['row', mode, locale, ids],
    queryFn: () => api<Card[]>(`/api/products?locale=${locale}&mode=${mode === 'recent' ? 'list' : 'recommended'}&ids=${ids!.join(',')}`),
    enabled,
    staleTime: 300_000,
  });
  if (mode === 'recent' && !enabled) return null;
  if (isPending)
    return (
      <section className="shell" aria-busy="true">
        <h2 className="mb-7 text-[2rem] md:mb-10 md:text-[2.75rem]">{t(mode)}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <CardSkeleton key={i} />)}
        </div>
      </section>
    );
  const products = data?.filter((product) => !hidden.includes(product.id));
  return products?.length ? <ProductRow title={t(mode)} products={products} /> : null;
}
