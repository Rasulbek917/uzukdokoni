'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Empty } from '@/components/ui/bits';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/form';
import { useToastError } from '@/hooks/use-shop';
import { addressSchema } from '@/lib/address';
import { api } from '@/lib/api';
import type { Locale } from '@/lib/locale';
import { REGION_CODES, REGIONS, type RegionCode } from '@/lib/regions';
import { useUi } from '@/store/shop';

type Values = z.input<typeof addressSchema>;
interface Address extends z.output<typeof addressSchema> {
  id: string;
}
const EMPTY: Values = { label: '', region: 'tashkent-city', district: '', street: '', landmark: '', isDefault: false };

export function AddressBook() {
  const t = useTranslations('account');
  const locale = useLocale() as Locale;
  const client = useQueryClient();
  const toast = useUi((s) => s.toast);
  const onError = useToastError();
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const { data } = useQuery({ queryKey: ['addresses'], queryFn: () => api<Address[]>('/api/account/addresses') });
  const changed = (text: string) => {
    toast(text);
    setEditing(null);
    void client.invalidateQueries({ queryKey: ['addresses'] });
  };
  const remove = useMutation({ mutationFn: (id: string) => api(`/api/account/addresses/${id}`, { method: 'DELETE' }), onSuccess: () => changed(t('deleted')), onError });
  const save = useMutation({
    mutationFn: (values: z.output<typeof addressSchema>) =>
      editing === 'new' ? api('/api/account/addresses', { json: values }) : api(`/api/account/addresses/${(editing as Address).id}`, { method: 'PUT', json: values }),
    onSuccess: () => changed(t('saved')),
    onError,
  });
  const add = <button type="button" onClick={() => setEditing('new')} className="btn btn-line">{t('addAddress')}</button>;
  return (
    <>
      {!data ? <div className="skeleton h-40" /> : data.length === 0 ? <Empty title={t('noAddresses')}>{add}</Empty> : (
        <>
          <ul className="mb-8 border-t border-line">
            {data.map((address) => (
              <li key={address.id} className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3 border-b border-line py-5">
                <div>
                  <p className="font-medium">{address.label || REGIONS[address.region as RegionCode]?.[locale]}{address.isDefault && <span className="ml-3 text-xs font-normal text-gold-dark">{t('default')}</span>}</p>
                  <p className="mt-1 text-sm text-muted">{[REGIONS[address.region as RegionCode]?.[locale], address.district, address.street, address.landmark].filter(Boolean).join(', ')}</p>
                </div>
                <div className="flex gap-5 text-sm">
                  <button type="button" onClick={() => setEditing(address)} className="link-line py-1 font-semibold">{t('edit')}</button>
                  <button type="button" onClick={() => remove.mutate(address.id)} disabled={remove.isPending} className="link-line py-1 text-muted">{t('delete')}</button>
                </div>
              </li>
            ))}
          </ul>
          {add}
        </>
      )}
      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('addAddress') : t('edit')}>
        {editing && <AddressForm initial={editing === 'new' ? EMPTY : editing} busy={save.isPending} onSave={(values) => save.mutate(values)} />}
      </Dialog>
    </>
  );
}

function AddressForm({ initial, busy, onSave }: { initial: Values; busy: boolean; onSave: (values: z.output<typeof addressSchema>) => void }) {
  const t = useTranslations('account');
  const c = useTranslations('checkout');
  const locale = useLocale() as Locale;
  const { register, handleSubmit, formState: { errors } } = useForm<Values, unknown, z.output<typeof addressSchema>>({
    resolver: zodResolver(addressSchema),
    defaultValues: { label: initial.label ?? '', region: initial.region, district: initial.district, street: initial.street, landmark: initial.landmark ?? '', isDefault: initial.isDefault },
  });
  return (
    <form noValidate onSubmit={handleSubmit(onSave)} className="grid gap-4 overflow-y-auto p-5 sm:grid-cols-2 md:p-6">
      <Field label={t('label')} error={errors.label?.message}>{(props) => <input {...props} {...register('label')} className="field" />}</Field>
      <Field label={c('region')} error={errors.region?.message}>
        {(props) => <select {...props} {...register('region')} className="field">{REGION_CODES.map((code) => <option key={code} value={code}>{REGIONS[code][locale]}</option>)}</select>}
      </Field>
      <Field label={c('district')} error={errors.district?.message}>{(props) => <input {...props} {...register('district')} className="field" />}</Field>
      <Field label={c('street')} error={errors.street?.message}>{(props) => <input {...props} {...register('street')} className="field" />}</Field>
      <Field label={c('landmark')} error={errors.landmark?.message} className="sm:col-span-2">{(props) => <input {...props} {...register('landmark')} className="field" />}</Field>
      <label className="flex items-center gap-3 text-sm sm:col-span-2"><input type="checkbox" {...register('isDefault')} className="h-5 w-5 accent-[var(--color-ink)]" />{t('default')}</label>
      <button disabled={busy} className="btn btn-solid sm:col-span-2">{t('save')}</button>
    </form>
  );
}
