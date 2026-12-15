'use client';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { useErrorText } from '@/hooks/use-shop';
import { Link } from '@/i18n/routing';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { ProductDetail } from '@/lib/types';
import { useUi } from '@/store/shop';
import { WishButton } from './product-card';
import { AddButton, SelectionPrice, useBuy, useSelection, VariantPicker } from './purchase';

export default function QuickView({ slug }: { slug: string | null }) {
  const t = useTranslations('card');
  const nav = useTranslations('nav');
  const locale = useLocale();
  const errorText = useErrorText();
  const show = useUi((s) => s.showQuickView);
  const close = () => show(null);
  const { data, error } = useQuery({
    queryKey: ['product', slug, locale],
    queryFn: () => api<ProductDetail>(`/api/products/${slug}?locale=${locale}`),
    enabled: slug !== null,
    staleTime: 60_000,
  });
  return (
    <Dialog open={slug !== null} onClose={close} title={data?.name ?? t('quickView')} bare className="[--dialog-width:980px]">
      <button type="button" onClick={close} className="icon-btn absolute top-2 right-2 z-10 bg-white" aria-label={nav('close')}><X size={20} strokeWidth={1.4} /></button>
      {data ? <Content key={data.id} product={data} close={close} /> : error ? <p role="alert" className="p-14 text-center">{errorText(error)}</p> : <div className="grid md:grid-cols-2"><div className="skeleton aspect-square" /><div className="space-y-4 p-8"><div className="skeleton h-9 w-3/4" /><div className="skeleton h-6 w-1/3" /><div className="skeleton h-28" /></div></div>}
    </Dialog>
  );
}

function Content({ product, close }: { product: ProductDetail; close: () => void }) {
  const t = useTranslations('product');
  const selection = useSelection(product);
  const buy = useBuy(selection);
  const [active, setActive] = useState(0);
  const own = product.images.filter((image) => image.metal === selection.metal);
  const images = (own.length ? own : product.images).slice(0, 4);
  const main = images[Math.min(active, images.length - 1)];
  return (
    <div className="grid overflow-y-auto overscroll-contain md:grid-cols-2">
      <div className="bg-cream">
        <div className="relative aspect-square">{main && <Image key={main.url} src={main.url} alt={main.alt} fill sizes="(min-width: 768px) 490px, 100vw" className="animate-fade object-cover" />}</div>
        <div className="flex justify-center gap-1.5 pb-4">
          {images.map((image, i) => (
            <button key={image.url} type="button" onClick={() => setActive(i)} aria-label={t('photo', { n: i + 1 })} aria-pressed={i === active} className={cn('relative h-16 w-16 border transition-colors', i === active ? 'border-ink' : 'border-transparent hover:border-line-strong')}>
              <Image src={image.url} alt="" fill sizes="96px" className="object-cover" />
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col p-5 md:p-8 md:pt-10">
        <div className="pr-10">
          <h2 className="text-[2rem]">{product.name}</h2>
          <p className="mt-1.5 text-xs text-muted">{t('sku')}: {selection.shown.sku}</p>
        </div>
        <div className="mt-4"><SelectionPrice selection={selection} /></div>
        <div className="mt-5"><VariantPicker product={product} selection={selection} missing={buy.missing} /></div>
        <div className="mt-7 flex gap-2">
          <AddButton buy={buy} className="flex-1" />
          <WishButton id={product.id} className="h-[3.25rem] w-[3.25rem] shrink-0" />
        </div>
        <Link href={`/product/${product.slug}?metal=${selection.metal}`} onClick={close} className="link-line mt-5 w-fit text-sm font-semibold">{t('details')}</Link>
      </div>
    </div>
  );
}
