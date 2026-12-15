'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Field } from '@/components/ui/form';
import { useToastError } from '@/hooks/use-shop';
import { useRouter } from '@/i18n/routing';
import { api } from '@/lib/api';
import { formatPhone } from '@/lib/phone';
import { useUi } from '@/store/shop';

export function ProfileForm({ name: initialName, email: initialEmail, phone }: { name: string; email: string; phone: string | null }) {
  const t = useTranslations('account');
  const c = useTranslations('checkout');
  const router = useRouter();
  const client = useQueryClient();
  const toast = useUi((s) => s.toast);
  const onError = useToastError();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [tried, setTried] = useState(false);
  const nameError = name.trim().length < 3 ? 'name' : undefined;
  const emailError = email && !/^\S+@\S+\.\S+$/.test(email) ? 'email' : undefined;
  const save = useMutation({
    mutationFn: () => api('/api/account/profile', { method: 'PATCH', json: { name, email } }),
    onSuccess: () => {
      toast(t('saved'));
      void client.invalidateQueries({ queryKey: ['me'] });
      router.refresh();
    },
    onError,
  });
  return (
    <form
      noValidate className="max-w-md space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (!nameError && !emailError) save.mutate();
      }}
    >
      <Field label={c('name')} error={tried ? nameError : undefined}>{(props) => <input {...props} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className="field" />}</Field>
      <Field label={t('email')} error={tried ? emailError : undefined}>{(props) => <input {...props} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className="field" />}</Field>
      {phone && <Field label={c('phone')} hint={t('phoneFixed')}>{(props) => <input {...props} value={formatPhone(phone)} readOnly className="field bg-cream text-muted tabular-nums" />}</Field>}
      <button disabled={save.isPending} className="btn btn-solid">{t('save')}</button>
    </form>
  );
}
