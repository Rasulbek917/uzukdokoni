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

export function ProfileForm({ name: initialName, phone }: { name: string; phone: string | null }) {
  const t = useTranslations('account');
  const c = useTranslations('checkout');
  const router = useRouter();
  const client = useQueryClient();
  const toast = useUi((s) => s.toast);
  const onError = useToastError();
  const [name, setName] = useState(initialName);
  const [tried, setTried] = useState(false);
  const nameError = name.trim().length < 3 ? 'name' : undefined;
  const save = useMutation({
    mutationFn: () => api('/api/account/profile', { method: 'PATCH', json: { name } }),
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
        if (!nameError) save.mutate();
      }}
    >
      <Field label={c('name')} error={tried ? nameError : undefined}>{(props) => <input {...props} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className="field" />}</Field>
      {phone && <Field label={c('phone')} hint={t('phoneFixed')}>{(props) => <input {...props} value={formatPhone(phone)} readOnly className="field bg-cream text-muted tabular-nums" />}</Field>}
      <button disabled={save.isPending} className="btn btn-solid">{t('save')}</button>
    </form>
  );
}
