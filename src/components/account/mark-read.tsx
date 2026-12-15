'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useToastError } from '@/hooks/use-shop';
import { useRouter } from '@/i18n/routing';
import { api } from '@/lib/api';

export function MarkRead() {
  const t = useTranslations('account');
  const router = useRouter();
  const client = useQueryClient();
  const onError = useToastError();
  const mark = useMutation({
    mutationFn: () => api('/api/account/notifications', { method: 'POST' }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['me'] });
      router.refresh();
    },
    onError,
  });
  return <button type="button" disabled={mark.isPending} onClick={() => mark.mutate()} className="btn btn-line btn-sm mt-6">{t('markRead')}</button>;
}
