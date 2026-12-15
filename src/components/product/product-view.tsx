'use client';
import dynamic from 'next/dynamic';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Breadcrumbs } from '@/components/ui/bits';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import type { Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import type { ProductDetail } from '@/lib/types';
import { useShop } from '@/store/shop';
import { Gallery, type Slide } from './gallery';
import { WishButton } from './product-card';
import { AddButton, OneClickDialog, SelectionPrice, ShareButton, useBuy, useSelection, VariantPicker } from './purchase';

const Viewer = dynamic(() => import('@/components/viewer/viewer'), { ssr: false });

/** Galereya va xarid paneli: metall almashsa surat, narx, artikul va zaxira birga almashadi. */
export function ProductView({ product }: { product: ProductDetail }) {
  const t = useTranslations('product');
  const nav = useTranslations('nav');
  const locale = useLocale() as Locale;
  const selection = useSelection(product);
  const buy = useBuy(selection);
  const view = useShop((s) => s.view);
  const [viewer, setViewer] = useState<'closed' | 'open' | 'hidden'>('closed');
  const button = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const [sticky, setSticky] = useState(false);
  const { setMetal } = selection;

  useEffect(() => {
    // Kartadagi rang yoki qidiruvdan kelgan ?metal= tanlovi. Sahifa hamma uchun bir xil keshlangani uchun brauzerda o'qiladi.
    const wanted = new URLSearchParams(location.search).get('metal');
    const id = requestAnimationFrame(() => {
      view(product.id);
      if (wanted && product.metals.some((m) => m.code === wanted)) setMetal(wanted);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- faqat sahifa ochilganda
  }, [product.id]);

  useEffect(() => {
    // Pastki chegara cheksiz: tugma faqat ekrandan yuqoriga chiqib ketganda "ko'rinmaydi", sahifa boshiga birdan qaytilganda ham
    const watcher = new IntersectionObserver(([entry]) => setSticky(entry?.isIntersecting === false), { rootMargin: '0px 0px 100000px 0px' });
    if (button.current) watcher.observe(button.current);
    return () => watcher.disconnect();
  }, []);

  const own = product.images.filter((image) => image.metal === selection.metal || image.metal === null);
  const slides: Slide[] = [
    ...(own.length ? own : product.images).map((image) => ({ kind: 'image' as const, url: image.url, alt: image.alt })),
    ...product.videos.map((video) => ({ kind: 'video' as const, url: video.url, alt: t('video'), poster: video.poster })),
  ];
  const has360 = product.frames.length > 0 || product.model !== null;
  const { shown } = selection;

  return (
    <div className="shell pt-5 md:pt-8">
      <Breadcrumbs items={[{ label: nav('catalog'), href: '/catalog' }, ...(product.category ? [{ label: product.category.name, href: `/catalog?category=${product.category.slug}` }] : []), { label: product.name }]} />
      <div className="mt-5 grid gap-x-14 gap-y-8 lg:mt-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] 2xl:gap-x-20">
        <div className="lg:sticky lg:top-28 lg:self-start"><Gallery key={own.length ? selection.metal : 'all'} slides={slides} onOpen360={has360 ? () => setViewer('open') : undefined} /></div>
        <div className="lg:max-w-[520px]">
          {product.collection && <Link href={`/collections/${product.collection.slug}`} className="link-line text-sm text-gold-dark">{product.collection.name}</Link>}
          <div className="mt-1 flex items-start justify-between gap-3">
            <h1 className="text-[2.25rem] md:text-[3rem]">{product.name}</h1>
            <div className="-mr-2.5 flex shrink-0"><ShareButton title={product.name} /><WishButton id={product.id} /></div>
          </div>
          <p className="mt-2 text-[0.8125rem] text-muted">{t('sku')}: <span className="tabular-nums">{shown.sku}</span></p>
          <div className="mt-5"><SelectionPrice selection={selection} /></div>
          <div ref={picker} className="mt-6 scroll-mt-28 border-t border-line pt-6"><VariantPicker product={product} selection={selection} missing={buy.missing} /></div>
          <div ref={button} className="mt-8 grid gap-2.5">
            <AddButton buy={buy} className="w-full" />
            <button type="button" onClick={buy.startOneClick} disabled={buy.soldOut} className="btn btn-line w-full">{t('oneClick')}</button>
          </div>
          <Specs product={product} selection={selection} />
        </div>
      </div>

      <div inert={!sticky} className={cn('fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 flex items-center gap-3 border-t border-line bg-white px-5 py-2.5 transition-[transform,opacity] duration-300 ease-lux lg:hidden', !sticky && 'translate-y-full opacity-0')}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-muted">{product.name}</p>
          <p className="font-semibold tabular-nums">{formatPrice(shown.price, locale)}</p>
        </div>
        <div onClickCapture={() => !selection.variant && picker.current?.scrollIntoView({ behavior: 'smooth' })} role="presentation"><AddButton buy={buy} className="btn-sm" /></div>
      </div>

      <OneClickDialog buy={buy} variant={selection.variant} name={product.name} />
      {viewer !== 'closed' && <Viewer media={{ name: product.name, frames: product.frames, model: product.model }} open={viewer === 'open'} onClose={() => setViewer('hidden')} />}
    </div>
  );
}

function Specs({ product, selection }: { product: ProductDetail; selection: ReturnType<typeof useSelection> }) {
  const t = useTranslations('product');
  const c = useTranslations('card');
  const locale = useLocale();
  const number = (value: number) => value.toLocaleString(locale === 'en' ? 'en' : 'ru', { maximumFractionDigits: 2 });
  const { stone } = product;
  const rows: [string, string][] = [
    [t('metal'), product.metals.find((m) => m.code === selection.metal)?.name ?? ''],
    [t('purity'), c('purity', { value: selection.purity })],
    [t('weight'), c('gram', { value: number(selection.shown.weight) })],
    ...(product.bandWidth ? [[t(`width_${product.kind}`), t('mm', { value: number(product.bandWidth) })] as [string, string]] : []),
    [t('stone'), stone?.name ?? t('noStone')],
    ...(stone?.milliCt ? [[t('stoneWeight'), t('carat', { value: number(stone.milliCt / 1000) })] as [string, string]] : []),
    ...(stone?.shape && t.has(`shape_${stone.shape}` as 'shape_ROUND') ? [[t('stoneShape'), t(`shape_${stone.shape}` as 'shape_ROUND')] as [string, string]] : []),
    [t('gender'), t(`gender_${product.gender}`)],
  ];
  return (
    <section className="mt-10 border-t border-line pt-7">
      <h2 className="text-2xl">{t('specs')}</h2>
      <dl className="mt-4 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6 border-b border-line py-2.5"><dt className="text-muted">{label}</dt><dd className="text-right">{value}</dd></div>
        ))}
      </dl>
    </section>
  );
}
