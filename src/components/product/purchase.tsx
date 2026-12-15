'use client';
import { useMutation } from '@tanstack/react-query';
import { Check, Share2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { MetalSwatch, Price } from '@/components/ui/bits';
import { Dialog } from '@/components/ui/dialog';
import { Field, PhoneInput } from '@/components/ui/form';
import { useMe, useToastError } from '@/hooks/use-shop';
import { Link } from '@/i18n/routing';
import { api, ClientError } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { Locale } from '@/lib/locale';
import { oneClickSchema } from '@/lib/order';
import { formatSize } from '@/lib/product-kind';
import type { ProductDetail, Variant } from '@/lib/types';
import { useShop, useUi } from '@/store/shop';

/** Metall, proba va o'lcham tanlovi. O'lcham ataylab oldindan tanlanmaydi: uni mijoz biladi. */
export function useSelection(product: ProductDetail, initialMetal?: string | null) {
  const { variants } = product;
  const first = variants.find((v) => v.metal === initialMetal) ?? variants.find((v) => v.metal === product.metals[0]?.code && v.stock > 0) ?? variants[0]!;
  const [metal, setMetalState] = useState(first.metal);
  const [purity, setPurityState] = useState(first.purity);
  const [size, setSize] = useState<number | null>(null);
  const sized = variants.some((v) => v.size !== null);
  const purities = [...new Set(variants.filter((v) => v.metal === metal).map((v) => v.purity))].sort();
  const group = variants.filter((v) => v.metal === metal && v.purity === purity).sort((a, b) => (a.size ?? 0) - (b.size ?? 0));
  const variant = sized ? (group.find((v) => v.size === size) ?? null) : (group[0] ?? null);
  const cheapest = group.reduce<Variant | null>((min, v) => (!min || v.price < min.price ? v : min), null)!;
  return {
    metal, purity, size, sized, purities, group, variant, setSize,
    /** O'lcham tanlanmaguncha eng arzon variant narxi «dan» bilan ko'rsatiladi */
    shown: variant ?? cheapest,
    range: !variant && group.some((v) => v.price !== cheapest.price),
    setMetal(code: string) {
      setMetalState(code);
      if (!variants.some((v) => v.metal === code && v.purity === purity)) setPurityState(variants.find((v) => v.metal === code)!.purity);
    },
    setPurity: setPurityState,
  };
}
export type Selection = ReturnType<typeof useSelection>;

function Choices({ label, value, aside, children }: { label: string; value?: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <fieldset>
      <div className="mb-2.5 flex items-baseline justify-between gap-4 text-sm">
        <legend className="float-left"><span className="text-muted">{label}</span>{value && <span className="ml-2 font-medium">{value}</span>}</legend>
        {aside}
      </div>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

export function VariantPicker({ product, selection, missing }: { product: ProductDetail; selection: Selection; missing: boolean }) {
  const t = useTranslations('product');
  const c = useTranslations('card');
  const locale = useLocale();
  const { metal, purity, size, purities, group, sized } = selection;
  const ring = product.kind === 'ring';
  return (
    <div className="space-y-6">
      <Choices label={t('metal')} value={product.metals.find((m) => m.code === metal)?.name}>
        {product.metals.map((item) => (
          <button key={item.code} type="button" role="radio" aria-checked={item.code === metal} aria-label={item.name} title={item.name} onClick={() => selection.setMetal(item.code)} className={cn('grid h-11 w-11 place-items-center rounded-full border transition-colors duration-200', item.code === metal ? 'border-ink' : 'border-transparent hover:border-line-strong')}>
            <MetalSwatch hex={item.hex} accent={item.hexAccent} size={28} />
          </button>
        ))}
      </Choices>
      <Choices label={t('purity')}>
        {purities.map((value) => <button key={value} type="button" role="radio" aria-checked={value === purity} onClick={() => selection.setPurity(value)} className="choice min-w-18">{c('purity', { value })}</button>)}
      </Choices>
      {sized && (
        <div>
          <Choices
            label={t(ring ? 'size' : 'length')} value={size ? formatSize(size, locale, product.kind) : undefined}
            aside={ring && <Link href="/size-guide" target="_blank" className="link-line text-xs font-semibold">{t('sizeGuide')}</Link>}
          >
            {group.map((v) => (
              <button key={v.id} type="button" role="radio" aria-checked={v.size === size} data-soldout={v.stock < 1} title={v.stock < 1 ? t('outOfStock') : undefined} onClick={() => selection.setSize(v.size)} className={cn('choice min-w-13 px-2 tabular-nums', missing && !size && 'border-danger')}>
                {formatSize(v.size!, locale, product.kind)}
              </button>
            ))}
          </Choices>
          {product.kind !== 'ring' && <p className="mt-2.5 text-[0.8125rem] text-muted">{t(`lengthHint_${product.kind}`)}</p>}
          {missing && !size && <p role="alert" className="mt-2 text-sm text-danger">{t('chooseSize')}</p>}
        </div>
      )}
    </div>
  );
}

export function SelectionPrice({ selection }: { selection: Selection }) {
  const t = useTranslations('product');
  const { shown, range, variant } = selection;
  const card = useTranslations('card');
  const pct = shown.oldPrice && shown.oldPrice > shown.price ? Math.round(((shown.oldPrice - shown.price) / shown.oldPrice) * 100) : 0;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div key={shown.id} className="flex animate-fade items-baseline gap-2">
          <Price value={shown.price} old={shown.oldPrice} size="lg" />
          {range && <span className="text-sm text-muted">{card('from', { price: '' }).trim()}</span>}
        </div>
        {pct > 0 && <span className="bg-gold-dark px-2 py-1 text-xs leading-none font-semibold text-white">{card('sale', { value: pct })}</span>}
      </div>
      <p aria-live="polite" className={cn('mt-2 min-h-5 text-sm', !variant ? 'text-muted' : variant.stock < 1 ? 'text-danger' : 'text-success')}>
        {variant ? (variant.stock < 1 ? t('outOfStock') : variant.stock <= 3 ? t('lastItems', { count: variant.stock }) : t('inStock')) : t('chooseSize')}
      </p>
    </div>
  );
}

/** Savatga qo'shish va bir bosishda buyurtma. `missing` — o'lcham tanlanmagan holda bosilgan. */
export function useBuy(selection: Selection) {
  const [missing, setMissing] = useState(false);
  const [added, setAdded] = useState(false);
  const [oneClick, setOneClick] = useState(false);
  const add = useShop((s) => s.add);
  const open = useUi((s) => s.open);
  const { variant } = selection;
  const guard = () => {
    if (variant) return variant.stock > 0;
    setMissing(true);
    return false;
  };
  return {
    missing, added, oneClick, soldOut: variant !== null && variant.stock < 1,
    closeOneClick: () => setOneClick(false),
    addToCart() {
      if (!guard()) return false;
      add({ variantId: variant!.id, quantity: 1 });
      setAdded(true);
      setTimeout(() => {
        setAdded(false);
        open('cart');
      }, 520);
      return true;
    },
    startOneClick: () => guard() && setOneClick(true),
  };
}
export type Buy = ReturnType<typeof useBuy>;

export function AddButton({ buy, className }: { buy: Buy; className?: string }) {
  const t = useTranslations('product');
  return (
    <button type="button" onClick={buy.addToCart} disabled={buy.soldOut || buy.added} className={cn('btn btn-solid disabled:opacity-100', buy.soldOut && 'disabled:opacity-45', className)}>
      {buy.added && <Check size={17} className="animate-beat" />}
      {t(buy.soldOut ? 'outOfStock' : buy.added ? 'added' : 'addToCart')}
    </button>
  );
}

export function ShareButton({ title, className }: { title: string; className?: string }) {
  const t = useTranslations('product');
  const toast = useUi((s) => s.toast);
  const share = async () => {
    const data = { title, url: location.href };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share(data).catch(() => undefined);
    await navigator.clipboard.writeText(data.url);
    toast(t('copied'));
  };
  return <button type="button" onClick={() => void share()} aria-label={t('share')} title={t('share')} className={cn('icon-btn', className)}><Share2 size={19} strokeWidth={1.4} /></button>;
}

export function OneClickDialog({ buy, variant, name }: { buy: Buy; variant: Variant | null; name: string }) {
  const t = useTranslations('product');
  return (
    <Dialog open={buy.oneClick && variant !== null} onClose={buy.closeOneClick} title={t('oneClick')}>
      {variant && <OneClickForm variant={variant} name={name} onDone={buy.closeOneClick} />}
    </Dialog>
  );
}

function OneClickForm({ variant, name, onDone }: { variant: Variant; name: string; onDone: () => void }) {
  const t = useTranslations('product');
  const checkout = useTranslations('checkout');
  const order = useTranslations('order');
  const locale = useLocale() as Locale;
  const { data } = useMe();
  const toastError = useToastError();
  const [form, setForm] = useState({ name: data?.user?.name ?? '', phone: data?.user?.phone ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [key] = useState(() => crypto.randomUUID());
  const send = useMutation({
    mutationFn: () => api<{ number: string; token: string }>('/api/orders/one-click', { json: { ...form, variantId: variant.id, locale, idempotencyKey: key } }),
    onError: (error) => {
      const fields = error instanceof ClientError && error.code === 'validation' ? (error.details as Record<string, string> | undefined) : undefined;
      if (fields && Object.keys(fields).length) setErrors(fields);
      else toastError(error);
    },
  });
  if (send.data)
    return (
      <div className="p-6 text-center md:p-8">
        <p role="status" className="font-display text-2xl">{t('oneClickDone', { number: send.data.number })}</p>
        <Link href={`/order/${send.data.token}`} onClick={onDone} className="btn btn-solid mt-6">{order('status')}</Link>
      </div>
    );
  return (
    <form
      noValidate
      className="space-y-4 overflow-y-auto p-5 md:p-6"
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = oneClickSchema.safeParse({ ...form, variantId: variant.id, locale, idempotencyKey: key });
        if (parsed.success) return send.mutate();
        setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
      }}
    >
      <p className="text-sm text-muted">{t('oneClickText')}</p>
      <p className="border-y border-line py-3 text-sm font-medium">{name}<span className="ml-2 font-normal text-muted">{variant.sku}</span></p>
      <Field label={checkout('name')} error={errors.name}>
        {(props) => <input {...props} className="field" autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />}
      </Field>
      <Field label={checkout('phone')} error={errors.phone}>
        {(props) => <PhoneInput {...props} value={form.phone} onChange={(phone) => setForm({ ...form, phone })} />}
      </Field>
      <button className="btn btn-solid w-full" disabled={send.isPending}>{t('oneClickSend')}</button>
    </form>
  );
}
