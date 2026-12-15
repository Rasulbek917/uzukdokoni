'use client';
import { useMutation } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useToastError } from '@/hooks/use-shop';
import { useRouter } from '@/i18n/routing';
import { api } from '@/lib/api';
import type { IdentityData } from '@/lib/identity';
import { useUi } from '@/store/shop';
import { IdentityForm } from './identity-form';

interface Props {
  masked: IdentityData | null;
  /** Yozuv bor, lekin joriy shifr kaliti bilan ochilmadi */
  locked: boolean;
  dates: { birthDate: string; issuedAt: string } | null;
}

/** Saqlangan pasport faqat oxirgi raqamlari bilan ko'rinadi, almashtirish uchun qayta kiritiladi. */
export function IdentityCard({ masked, locked, dates }: Props) {
  const t = useTranslations('identity');
  const a = useTranslations('account');
  const router = useRouter();
  const toast = useUi((s) => s.toast);
  const toastError = useToastError();
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view');
  const finish = (message: string) => {
    toast(message);
    setMode('view');
    router.refresh();
  };
  const remove = useMutation({ mutationFn: () => api('/api/account/identity', { method: 'DELETE' }), onSuccess: () => finish(a('deleted')), onError: toastError });
  const exists = masked !== null || locked;
  const rows: [string, string][] = masked && dates
    ? [[t('fullName'), masked.fullName], [t('birthDate'), dates.birthDate], [t('document'), masked.document], [t('pinfl'), masked.pinfl], [t('issuedAt'), dates.issuedAt]]
    : [];
  return (
    <section className="max-w-2xl border-t border-line-strong pt-6">
      <h2 className="text-[1.75rem]">{t('title')}</h2>
      <p className="mt-2 mb-6 flex gap-2.5 text-sm text-muted"><ShieldCheck size={18} strokeWidth={1.4} className="mt-0.5 shrink-0 text-gold-dark" />{t('safe')}</p>
      {locked && mode !== 'edit' && <p role="alert" className="mb-5 text-sm text-danger">{t('locked')}</p>}
      {mode === 'edit' || !exists ? (
        <IdentityForm initial={masked ? { fullName: masked.fullName, birthDate: masked.birthDate, issuedAt: masked.issuedAt } : {}} submit={a('save')} onSaved={() => finish(a('saved'))}>
          {exists && <button type="button" onClick={() => setMode('view')} className="link-line text-sm text-muted">{a('cancel')}</button>}
        </IdentityForm>
      ) : (
        <>
          <dl className="text-sm">
            {rows.filter(([, text]) => text).map(([label, text]) => <div key={label} className="grid gap-x-4 border-b border-line py-2.5 sm:grid-cols-[14rem_1fr]"><dt className="text-muted">{label}</dt><dd className="tabular-nums">{text}</dd></div>)}
          </dl>
          {mode === 'delete' ? (
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <p className="text-sm">{t('deleteAsk')}</p>
              <button type="button" disabled={remove.isPending} onClick={() => remove.mutate()} className="btn btn-solid btn-sm">{a('delete')}</button>
              <button type="button" onClick={() => setMode('view')} className="link-line text-sm text-muted">{a('cancel')}</button>
            </div>
          ) : (
            <div className="mt-5 flex gap-6 text-sm">
              <button type="button" onClick={() => setMode('edit')} className="link-line font-semibold">{a('edit')}</button>
              <button type="button" onClick={() => setMode('delete')} className="link-line text-muted">{a('delete')}</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
