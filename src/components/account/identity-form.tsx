'use client';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Field } from '@/components/ui/form';
import { useToastError } from '@/hooks/use-shop';
import { Link } from '@/i18n/routing';
import { api } from '@/lib/api';
import { identitySchema } from '@/lib/identity';

interface Props {
  initial: { fullName?: string; birthDate?: string; issuedAt?: string };
  submit: string;
  onSaved: () => void;
  children?: ReactNode;
}

/** Pasport formasi. Brauzerdagi tekshiruv serverdagi bilan bitta sxema. */
export function IdentityForm({ initial, submit, onSaved, children }: Props) {
  const t = useTranslations('identity');
  const toastError = useToastError();
  const [value, setValue] = useState({ fullName: '', birthDate: '', document: '', pinfl: '', issuedAt: '', consent: false, ...initial });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<typeof value>) => {
    setValue({ ...value, ...patch });
    setErrors(Object.fromEntries(Object.entries(errors).filter(([key]) => !(key in patch))));
  };
  const save = useMutation({ mutationFn: () => api('/api/account/identity', { method: 'PUT', json: value }), onSuccess: onSaved, onError: toastError });
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form
      noValidate autoComplete="off" className="grid gap-5 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = identitySchema.safeParse(value);
        if (parsed.success) return save.mutate();
        const found: Record<string, string> = {};
        for (const issue of parsed.error.issues) found[String(issue.path[0])] ??= issue.message;
        setErrors(found);
        const form = event.currentTarget;
        requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      }}
    >
      <Field className="sm:col-span-2" label={t('fullName')} hint={t('fullNameHint')} error={errors.fullName}>{(props) => <input {...props} value={value.fullName} onChange={(e) => set({ fullName: e.target.value })} className="field" />}</Field>
      <Field label={t('document')} hint={t('documentHint')} error={errors.document}>{(props) => <input {...props} value={value.document} maxLength={10} autoCapitalize="characters" placeholder="AB 1234567" onChange={(e) => set({ document: e.target.value.toUpperCase() })} className="field tabular-nums" />}</Field>
      <Field label={t('birthDate')} error={errors.birthDate}>{(props) => <input {...props} type="date" min="1910-01-01" max={today} value={value.birthDate} onChange={(e) => set({ birthDate: e.target.value })} className="field" />}</Field>
      <Field label={t('pinfl')} hint={t('pinflHint')} error={errors.pinfl}>{(props) => <input {...props} value={value.pinfl} inputMode="numeric" maxLength={14} onChange={(e) => set({ pinfl: e.target.value.replace(/\D/g, '') })} className="field tabular-nums" />}</Field>
      <Field label={t('issuedAt')} error={errors.issuedAt}>{(props) => <input {...props} type="date" min="1990-01-01" max={today} value={value.issuedAt} onChange={(e) => set({ issuedAt: e.target.value })} className="field" />}</Field>
      <div className="sm:col-span-2">
        <label className="flex gap-3 text-sm">
          <input type="checkbox" checked={value.consent} aria-invalid={Boolean(errors.consent)} onChange={(e) => set({ consent: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-gold-dark" />
          <span>{t.rich('consent', { link: (text) => <Link href="/privacy" target="_blank" className="underline underline-offset-2">{text}</Link> })}</span>
        </label>
        {errors.consent && <p role="alert" className="mt-1.5 text-[0.8125rem] text-danger">{t('consentNeeded')}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:col-span-2">
        <button disabled={save.isPending} className="btn btn-solid max-sm:w-full">{submit}</button>
        {children}
      </div>
    </form>
  );
}
