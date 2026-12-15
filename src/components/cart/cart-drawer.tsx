'use client';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Empty, Price } from '@/components/ui/bits';
import { Dialog } from '@/components/ui/dialog';
import { useCartQuote, useHydrated } from '@/hooks/use-shop';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import type { Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { EASE } from '@/lib/motion';
import { MAX_QUANTITY } from '@/lib/order';
import type { CartLine, CartQuote } from '@/lib/types';
import { useShop, useUi } from '@/store/shop';

export function CartDrawer() {
  const t = useTranslations('cart');
  const open = useUi((s) => s.cart);
  const close = useUi((s) => s.close);
  const hydrated = useHydrated();
  const items = useShop((s) => s.items);
  const { data, isError, isFetching, refetch } = useCartQuote(open);
  const errors = useTranslations('errors');
  const empty = hydrated && (!items.length || (data && !isFetching && !data.lines.length));

  return (
    <Dialog open={open} onClose={close} side="right" title={t('title')}>
      {empty ? (
        <div className="flex-1 overflow-y-auto px-5">
          <Empty title={t('empty')} text={t('emptyText')}>
            <Link href="/catalog" onClick={close} className="btn btn-solid">{t('toCatalog')}</Link>
          </Empty>
        </div>
      ) : isError ? (
        <div className="flex-1 px-5">
          <Empty title={errors('network')}><button type="button" className="btn btn-line" onClick={() => void refetch()}>{errors('retry')}</button></Empty>
        </div>
      ) : !data ? (
        <div className="flex-1 space-y-5 p-5 md:p-6">
          {items.map((_, i) => <div key={i} className="flex gap-4"><div className="skeleton h-24 w-24" /><div className="flex-1 space-y-2.5 pt-1"><div className="skeleton h-4 w-3/4" /><div className="skeleton h-3 w-1/2" /></div></div>)}
        </div>
      ) : (
        <>
          <CartLines quote={data} className="flex-1 overflow-y-auto overscroll-contain px-5 md:px-6" />
          <div className="shrink-0 border-t border-line bg-cream px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:px-6">
            <PromoCode quote={data} />
            <Totals quote={data} />
            <Link href="/checkout" onClick={close} className={cn('btn btn-solid mt-5 w-full', isFetching && 'opacity-70')}>{t('checkout')}</Link>
          </div>
        </>
      )}
    </Dialog>
  );
}

/** Server narx va zaxirani qaytadan tekshiradi; tugagan mahsulotlar savatdan o'zi chiqadi. */
export function CartLines({ quote, className, compact }: { quote: CartQuote; className?: string; compact?: boolean }) {
  const t = useTranslations('cart');
  const store = useShop;
  useEffect(() => {
    const keys = new Map(quote.lines.map((line) => [line.key, line]));
    const { items, setItems } = store.getState();
    const next = items.flatMap((item) => {
      const line = keys.get('variantId' in item ? item.variantId : item.designCode);
      return line ? ['variantId' in item && line.adjusted ? { ...item, quantity: line.quantity } : item] : [];
    });
    if (quote.removed > 0 && next.length === quote.lines.length && next.length < items.length) {
      useUi.getState().toast(t('removed', { count: quote.removed }), 'error');
      setItems(next);
    } else if (quote.lines.some((line) => line.adjusted) && next.length === items.length) setItems(next);
  }, [quote, store, t]);
  return (
    <ul className={className}>
      <AnimatePresence initial={false}>
        {quote.lines.map((line) => (
          <motion.li key={line.key} layout="position" exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.28, ease: EASE }} className="overflow-hidden border-b border-line last:border-0">
            <Line line={line} compact={compact} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

function Line({ line, compact }: { line: CartLine; compact?: boolean }) {
  const t = useTranslations('cart');
  const remove = useShop((s) => s.remove);
  const setQuantity = useShop((s) => s.setQuantity);
  const close = useUi((s) => s.close);
  const href = line.slug ? `/product/${line.slug}` : `/custom-ring?design=${line.designCode}`;
  const max = Math.min(line.stock, MAX_QUANTITY);
  return (
    <div className={cn('flex gap-4', compact ? 'py-4' : 'py-5')}>
      <Link href={href} onClick={close} tabIndex={-1} aria-hidden className={cn('relative shrink-0 overflow-hidden bg-cream', compact ? 'h-18 w-18' : 'h-24 w-24')}>
        {line.image && <Image src={line.image} alt="" fill sizes="160px" className="object-cover" unoptimized={line.kind === 'custom'} />}
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <Link href={href} onClick={close} className="text-sm leading-snug font-medium hover:text-gold-dark">{line.name}</Link>
          {!compact && (
            <button type="button" onClick={() => remove(line.key)} aria-label={`${t('remove')}: ${line.name}`} className="icon-btn -mt-2.5 -mr-3 shrink-0 text-muted"><X size={16} strokeWidth={1.5} /></button>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted">{line.details}</p>
        {line.kind === 'custom' && <p className="mt-0.5 text-xs text-gold-dark">{t('customNote')}</p>}
        <div className="mt-2.5 flex items-center justify-between gap-3">
          {line.kind === 'product' && !compact ? (
            <div className="flex items-center border border-line-strong" role="group" aria-label={t('quantity')}>
              <button type="button" className="grid h-9 w-9 place-items-center transition-colors hover:text-gold-dark disabled:opacity-30" disabled={line.quantity <= 1} onClick={() => setQuantity(line.key, line.quantity - 1)} aria-label={t('decrease')}><Minus size={14} /></button>
              <span className="w-6 text-center text-sm tabular-nums">{line.quantity}</span>
              <button type="button" className="grid h-9 w-9 place-items-center transition-colors hover:text-gold-dark disabled:opacity-30" disabled={line.quantity >= max} title={line.quantity >= max ? t('max') : undefined} onClick={() => setQuantity(line.key, line.quantity + 1)} aria-label={t('increase')}><Plus size={14} /></button>
            </div>
          ) : <span className="text-xs text-muted tabular-nums">{line.quantity} ×</span>}
          <Price value={line.price * line.quantity} old={line.oldPrice ? line.oldPrice * line.quantity : null} className="justify-end text-right" />
        </div>
        {line.adjusted && <p className="mt-1.5 text-xs text-danger">{t('adjusted', { stock: line.stock })}</p>}
      </div>
    </div>
  );
}

export function PromoCode({ quote }: { quote: CartQuote }) {
  const t = useTranslations('cart');
  const errors = useTranslations('errors');
  const locale = useLocale() as Locale;
  const coupon = useShop((s) => s.coupon);
  const setCoupon = useShop((s) => s.setCoupon);
  const [value, setValue] = useState('');
  const state = quote.coupon;
  if (state?.valid && coupon)
    return (
      <div className="flex items-center justify-between text-sm">
        <span className="text-success">{t('promoOn', { code: state.code })}</span>
        <button type="button" onClick={() => setCoupon(null)} className="link-line py-1 text-xs text-muted">{t('remove')}</button>
      </div>
    );
  const reason = state && !state.valid ? state.reason : null;
  const apply = () => setCoupon(value.trim().toUpperCase() || null);
  // <form> emas: buyurtma formasi ichida turadi, Enter buyurtmani yuborib qo'ymasligi kerak
  return (
    <div>
      <div className="flex">
        <input value={value} onChange={(event) => setValue(event.target.value)} maxLength={30} enterKeyHint="done"
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            apply();
          }}
          autoComplete="off" spellCheck={false} aria-label={t('promo')} aria-invalid={Boolean(reason)} placeholder={t('promo')} className="field min-h-11 border-r-0 py-1.5 text-sm uppercase placeholder:normal-case" />
        <button type="button" onClick={apply} className="btn btn-line btn-sm shrink-0">{t('apply')}</button>
      </div>
      {reason && <p role="alert" className="mt-1.5 text-xs text-danger">{errors.has(reason as 'couponInvalid') ? errors(reason as 'couponMinimum', { price: formatPrice(state!.minSubtotal, locale) }) : errors('couponInvalid')}</p>}
    </div>
  );
}

export function Totals({ quote, delivery }: { quote: CartQuote; delivery?: number }) {
  const t = useTranslations('cart');
  const locale = useLocale() as Locale;
  const prices = Object.values(quote.delivery).filter((price) => price > 0);
  const shipping = delivery ?? null;
  return (
    <dl className="mt-4 space-y-2 text-sm">
      <div className="flex justify-between"><dt className="text-muted">{t('subtotal')}</dt><dd className="tabular-nums">{formatPrice(quote.subtotal, locale)}</dd></div>
      {quote.discount > 0 && <div className="flex justify-between text-success"><dt>{t('discount')}</dt><dd className="tabular-nums">−{formatPrice(quote.discount, locale)}</dd></div>}
      <div className="flex justify-between">
        <dt className="text-muted">{t('delivery')}</dt>
        <dd className="tabular-nums">
          {shipping === null ? (prices.length ? t('deliveryFrom', { price: formatPrice(Math.min(...prices), locale) }) : t('deliveryFree')) : shipping ? formatPrice(shipping, locale) : t('deliveryFree')}
        </dd>
      </div>
      <div className="flex items-baseline justify-between border-t border-line-strong pt-3">
        <dt className="text-base">{t('total')}</dt>
        <dd className="text-xl font-semibold tabular-nums">{formatPrice(quote.subtotal - quote.discount + (shipping ?? 0), locale)}</dd>
      </div>
    </dl>
  );
}
