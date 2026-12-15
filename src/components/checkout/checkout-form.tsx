'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { CartLines, PromoCode, Totals } from '@/components/cart/cart-drawer';
import { Empty } from '@/components/ui/bits';
import { Field, PhoneInput } from '@/components/ui/form';
import { PageHead } from '@/components/ui/page-head';
import { useCartQuote, useErrorText, useHydrated, useMe } from '@/hooks/use-shop';
import { Link, useRouter } from '@/i18n/routing';
import { api, ClientError } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { EASE } from '@/lib/motion';
import { checkoutSchema, DELIVERY_METHODS, type CheckoutInput, type DeliveryMethodId } from '@/lib/order';
import { REGION_CODES, REGIONS } from '@/lib/regions';
import type { PaymentOption } from '@/lib/types';
import type { StoreInfo } from '@/server/content';
import { useShop, useUi } from '@/store/shop';

interface SavedAddress {
  id: string;
  label: string | null;
  region: string;
  district: string;
  street: string;
  landmark: string | null;
  isDefault: boolean;
}

export function CheckoutForm({ stores, payments, days }: { stores: StoreInfo[]; payments: PaymentOption[]; days: Record<DeliveryMethodId, string> }) {
  const t = useTranslations('checkout');
  const cart = useTranslations('cart');
  const nav = useTranslations('nav');
  const errorsT = useTranslations('errors');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const client = useQueryClient();
  const hydrated = useHydrated();
  const items = useShop((s) => s.items);
  const quote = useCartQuote();
  const { data: me } = useMe();
  const addresses = useQuery({ queryKey: ['addresses'], queryFn: () => api<SavedAddress[]>('/api/account/addresses'), enabled: Boolean(me?.user) });
  const toast = useUi((s) => s.toast);
  const errorText = useErrorText();
  // Tugma ikki marta bosilsa ham bitta buyurtma yaratiladi
  const key = useRef<string | null>(null);

  const form = useForm<CheckoutInput, unknown, z.output<typeof checkoutSchema>>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { name: '', phone: '', delivery: 'COURIER', storeId: stores[0]?.id ?? '', region: 'tashkent-city', district: '', street: '', landmark: '', comment: '', payment: 'CASH' },
  });
  const { register, control, setValue, getValues, formState: { errors } } = form;
  const [delivery, payment, storeId] = useWatch({ control, name: ['delivery', 'payment', 'storeId'] });

  useEffect(() => {
    if (!me?.user) return;
    if (!getValues('name') && me.user.name) setValue('name', me.user.name);
    if (!getValues('phone') && me.user.phone) setValue('phone', me.user.phone);
  }, [me, getValues, setValue]);

  const applyAddress = (address: SavedAddress) => {
    setValue('delivery', address.region === 'tashkent-city' ? 'COURIER' : 'REGIONAL');
    for (const field of ['region', 'district', 'street'] as const) setValue(field, address[field], { shouldValidate: true });
    setValue('landmark', address.landmark ?? '');
  };

  const send = useMutation({
    mutationFn: (customer: z.output<typeof checkoutSchema>) => {
      key.current ??= crypto.randomUUID();
      const { items, coupon } = useShop.getState();
      return api<{ number: string; token: string; paymentUrl: string | null }>('/api/orders', {
        json: { items, coupon: quote.data?.coupon?.valid ? coupon : null, locale, idempotencyKey: key.current, customer },
      });
    },
    onSuccess: ({ token, paymentUrl }) => {
      useShop.getState().clearCart();
      void client.invalidateQueries({ queryKey: ['me'] });
      if (paymentUrl) location.assign(paymentUrl);
      else router.push(`/order/${token}?new=1`);
    },
    onError: (error) => {
      key.current = null;
      toast(errorText(error), 'error');
      if (error instanceof ClientError && ['outOfStock', 'cartChanged', 'couponInvalid', 'couponExpired', 'couponUsed', 'couponMinimum'].includes(error.code)) void quote.refetch();
    },
  });

  const done = send.isPending || send.isSuccess;
  if (hydrated && !done && (!items.length || (quote.data && !quote.isFetching && !quote.data.lines.length)))
    return <div className="shell"><Empty title={cart('empty')} text={cart('emptyText')}><Link href="/catalog" className="btn btn-solid">{cart('toCatalog')}</Link></Empty></div>;

  const changeDelivery = (value: DeliveryMethodId) => {
    setValue('delivery', value);
    if (value === 'COURIER') setValue('region', 'tashkent-city');
    if (value === 'REGIONAL' && getValues('region') === 'tashkent-city') setValue('region', '');
  };
  const option = payments.find((p) => p.id === payment);
  const [before, after] = t('agree', { link: '|' }).split('|');

  return (
    <>
      <PageHead title={t('title')} />
      <form noValidate onSubmit={form.handleSubmit((values) => send.mutate(values))} className="shell grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-12">
          <Part title={t('contact')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('name')} error={errors.name?.message}>{(props) => <input {...props} {...register('name')} autoComplete="name" className="field" />}</Field>
              <Field label={t('phone')} error={errors.phone?.message}>
                {(props) => <Controller control={control} name="phone" render={({ field }) => <PhoneInput {...props} value={field.value} onChange={field.onChange} onBlur={field.onBlur} />} />}
              </Field>
            </div>
          </Part>

          <Part title={t('delivery')}>
            <div role="radiogroup" aria-label={t('delivery')} className="border-t border-line">
              {DELIVERY_METHODS.filter((id) => id !== 'PICKUP' || stores.length).map((id) => (
                <Option key={id} name="delivery" checked={delivery === id} onChange={() => changeDelivery(id)} title={t(id)} note={days[id]} aside={quote.data && (quote.data.delivery[id] ? formatPrice(quote.data.delivery[id], locale) : cart('deliveryFree'))} />
              ))}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={delivery === 'PICKUP' ? 'store' : 'address'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: EASE }} className="mt-6">
                {delivery === 'PICKUP' ? (
                  <div role="radiogroup" aria-label={t('store')} className="grid gap-3 sm:grid-cols-2">
                    {stores.map((store) => (
                      <label key={store.id} className={cn('block cursor-pointer border p-4 transition-colors duration-200 has-focus-visible:outline-2 has-focus-visible:outline-gold-dark', storeId === store.id ? 'border-ink' : 'border-line-strong hover:border-gold')}>
                        <input type="radio" value={store.id} {...register('storeId')} className="sr-only" />
                        <span className="font-medium">{store.name}</span>
                        <span className="mt-1 block text-sm text-muted">{store.address}</span>
                        <span className="block text-sm text-muted">{store.hours}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <>
                    {Boolean(addresses.data?.length) && (
                      <div className="mb-5">
                        <p className="mb-2 text-sm text-muted">{t('savedAddresses')}</p>
                        <div className="flex flex-wrap gap-2">
                          {addresses.data!.map((address) => <button key={address.id} type="button" onClick={() => applyAddress(address)} className="choice">{address.label || `${address.district}, ${address.street}`.slice(0, 40)}</button>)}
                        </div>
                      </div>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label={t('region')} error={errors.region?.message}>
                        {(props) => (
                          <select {...props} {...register('region', { onChange: (event) => setValue('delivery', event.target.value === 'tashkent-city' ? 'COURIER' : 'REGIONAL') })} className="field">
                            <option value="" disabled>{t('choose')}</option>
                            {REGION_CODES.map((code) => <option key={code} value={code}>{REGIONS[code][locale]}</option>)}
                          </select>
                        )}
                      </Field>
                      <Field label={t('district')} error={errors.district?.message}>{(props) => <input {...props} {...register('district')} autoComplete="address-level2" className="field" />}</Field>
                      <Field label={t('street')} error={errors.street?.message}>{(props) => <input {...props} {...register('street')} autoComplete="street-address" className="field" />}</Field>
                      <Field label={t('landmark')} error={errors.landmark?.message}>{(props) => <input {...props} {...register('landmark')} className="field" />}</Field>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
            <Field label={t('comment')} error={errors.comment?.message} className="mt-4">{(props) => <textarea {...props} {...register('comment')} rows={2} className="field" />}</Field>
          </Part>

          <Part title={t('payment')}>
            <div role="radiogroup" aria-label={t('payment')} className="border-t border-line">
              {payments.map(({ id, mode }) => (
                <Option key={id} name="payment" checked={payment === id} onChange={() => setValue('payment', id)} title={t(id)} aside={mode === 'sandbox' && <span className="border border-gold px-2 py-0.5 text-xs text-gold-dark">{t('sandbox')}</span>} />
              ))}
            </div>
            {option?.mode === 'sandbox' && <p className="mt-4 text-sm text-gold-dark">{t('sandboxNote')}</p>}
          </Part>
        </div>

        <aside className="bg-cream p-5 max-lg:-mx-5 md:p-8 lg:sticky lg:top-28">
          <h2 className="text-[1.75rem]">{t('summary')}</h2>
          {quote.data ? (
            <>
              <CartLines quote={quote.data} compact className="no-scrollbar mt-3 max-h-[40vh] overflow-y-auto" />
              <button type="button" onClick={() => useUi.getState().open('cart')} className="link-line mt-2 mb-6 text-sm font-semibold">{t('edit')}</button>
              <PromoCode quote={quote.data} />
              <Totals quote={quote.data} delivery={quote.data.delivery[delivery]} />
            </>
          ) : quote.isError ? (
            <button type="button" onClick={() => void quote.refetch()} className="btn btn-line btn-sm mt-5">{errorsT('retry')}</button>
          ) : <div className="skeleton mt-5 h-56" />}
          <button disabled={done || !quote.data} className="btn btn-solid mt-6 w-full">{option?.mode === 'offline' ? t('submit') : t('submitPay')}</button>
          <p className="mt-3 text-[0.8125rem] text-muted">{before}<Link href="/privacy" target="_blank" className="underline underline-offset-2">{nav('privacy').toLowerCase()}</Link>{after}</p>
        </aside>
      </form>
    </>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section><h2 className="mb-5 text-[1.75rem]">{title}</h2>{children}</section>
);

function Option({ name, checked, onChange, title, note, aside }: { name: string; checked: boolean; onChange: () => void; title: string; note?: string; aside?: ReactNode }) {
  return (
    <label className="flex min-h-15 cursor-pointer items-center gap-4 border-b border-line py-3 has-focus-visible:outline-2 has-focus-visible:outline-gold-dark">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <span aria-hidden className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors duration-200', checked ? 'border-ink' : 'border-line-strong')}>
        <span className={cn('h-2.5 w-2.5 rounded-full bg-ink transition-transform duration-200 ease-lux', !checked && 'scale-0')} />
      </span>
      <span className="min-w-0 flex-1">{title}{note && <span className="block text-[0.8125rem] text-muted">{note}</span>}</span>
      {aside && <span className="shrink-0 text-sm tabular-nums">{aside}</span>}
    </label>
  );
}
