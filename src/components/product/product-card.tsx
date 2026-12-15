'use client';
import { Eye, Heart, Rotate3d } from 'lucide-react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { MetalSwatch, Price } from '@/components/ui/bits';
import { useHydrated } from '@/hooks/use-shop';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { formatDecimal } from '@/lib/money';
import type { ProductCard as Card } from '@/lib/types';
import { useShop, useUi } from '@/store/shop';

export function WishButton({ id, className, size = 19 }: { id: string; className?: string; size?: number }) {
  const t = useTranslations('card');
  const hydrated = useHydrated();
  const active = useShop((s) => s.wishlist.includes(id)) && hydrated;
  const toggle = useShop((s) => s.toggleWish);
  return (
    <button type="button" aria-pressed={active} aria-label={t(active ? 'removeWish' : 'addWish')} onClick={() => toggle(id)} className={cn('icon-btn', className)}>
      <Heart key={String(active)} size={size} strokeWidth={1.4} className={cn('transition-colors duration-200', active && 'animate-beat fill-gold text-gold')} />
    </button>
  );
}

const SIZES = '(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw';

export function ProductCard({ product, priority, sizes = SIZES, prefer }: { product: Card; priority?: boolean; sizes?: string; /** Filtrda tanlangan metallar */ prefer?: string[] }) {
  const t = useTranslations('card');
  const locale = useLocale();
  const quickView = useUi((s) => s.showQuickView);
  const [picked, setMetal] = useState<number | null>(null);
  const metal = picked ?? Math.max(0, prefer ? product.metals.findIndex((m) => prefer.includes(m.code) || (m.hexAccent !== null && prefer.includes('TWO_TONE'))) : 0);
  const dot = product.metals[metal];
  const image = dot?.image ?? product.image;
  const second = dot?.imageAlt ?? product.imageAlt;
  const href = `/product/${product.slug}${metal && dot ? `?metal=${dot.code}` : ''}`;
  const badge = !product.inStock
    ? { text: t('soldOut'), tone: 'bg-white text-muted' }
    : product.discountPct > 0
      ? { text: t('sale', { value: product.discountPct }), tone: 'bg-gold-dark text-white' }
      : product.isNew
        ? { text: t('new'), tone: 'bg-white text-ink' }
        : product.isBestseller
          ? { text: t('bestseller'), tone: 'bg-white text-gold-dark' }
          : null;

  return (
    <article className="group/card relative flex h-full flex-col">
      <div className="relative aspect-square overflow-hidden bg-cream">
        <Link href={href} tabIndex={-1} aria-hidden className="absolute inset-0 block transition-transform duration-[600ms] ease-lux group-hover/card:scale-[1.05]">
          {image && (
            <Image
              key={image} src={image} alt="" fill sizes={sizes} priority={priority}
              className={cn('animate-fade object-cover transition-opacity duration-500 ease-lux', second && 'can-hover:group-hover/card:opacity-0')}
            />
          )}
          {second && (
            <Image
              key={second} src={second} alt="" fill sizes={sizes}
              className="object-cover opacity-0 transition-opacity duration-500 ease-lux max-lg:hidden can-hover:group-hover/card:opacity-100"
            />
          )}
        </Link>
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-col items-start gap-1.5 md:top-3.5 md:left-3.5">
          {badge && <span className={cn('px-2 py-1 text-[0.6875rem] leading-none font-semibold', badge.tone)}>{badge.text}</span>}
          {product.isSet && <span className="bg-white px-2 py-1 text-[0.6875rem] leading-none font-semibold">{t('set')}</span>}
        </div>
        <WishButton id={product.id} className="absolute top-0.5 right-0.5 md:top-1.5 md:right-1.5" />
        {product.has360 && (
          <span className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center gap-1.5 text-[0.6875rem] font-semibold text-muted transition-opacity duration-300 md:bottom-3.5 md:left-3.5 can-hover:group-hover/card:opacity-0">
            <Rotate3d size={15} strokeWidth={1.5} />{t('view360')}
          </span>
        )}
        <button
          type="button"
          onClick={() => quickView(product.slug)}
          className="absolute inset-x-3 bottom-3 hidden h-11 translate-y-3 items-center justify-center gap-2 bg-white text-xs font-semibold opacity-0 transition-[transform,opacity,background-color,color] duration-300 ease-lux group-hover/card:translate-y-0 group-hover/card:opacity-100 hover:bg-ink hover:text-white focus-visible:translate-y-0 focus-visible:opacity-100 can-hover:flex"
        >
          <Eye size={16} strokeWidth={1.5} />{t('quickView')}
        </button>
      </div>

      <div className="flex flex-1 flex-col pt-3.5 md:pt-4">
        <h3 className="font-sans text-[0.875rem] leading-snug font-medium tracking-normal md:text-[0.9375rem]">
          <Link href={href} className="after:absolute after:inset-x-0 after:bottom-0 after:h-24 after:content-['']">{product.name}</Link>
        </h3>
        <p className="mt-1 text-xs text-muted">
          <span className="max-md:hidden">{product.sku} · </span>
          {product.purities.join('/')} · {t('gram', { value: formatDecimal(product.weight, locale) })}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pt-2.5 md:min-h-[2.625rem]">
          <Price value={product.price} old={product.oldPrice} />
          {product.metals.length > 1 && (
            <div role="group" aria-label={t('colors')} className="relative z-10 -mr-1.5 flex max-md:hidden">
              {product.metals.map((item, index) => (
                <button key={item.code} type="button" aria-label={item.name} title={item.name} aria-pressed={index === metal} onMouseEnter={() => setMetal(index)} onClick={() => setMetal(index)} className="grid h-8 w-6 place-items-center">
                  <span className={cn('rounded-full p-[3px] transition-shadow duration-200', index === metal && 'shadow-[0_0_0_1px_var(--color-gold-dark)]')}>
                    <MetalSwatch hex={item.hex} accent={item.hexAccent} size={11} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export function CardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton aspect-square" />
      <div className="skeleton mt-4 h-4 w-3/4" />
      <div className="skeleton mt-2 h-3 w-1/2" />
      <div className="skeleton mt-4 h-4 w-2/5" />
    </div>
  );
}
