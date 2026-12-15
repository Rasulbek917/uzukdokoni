'use client';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useToastError } from '@/hooks/use-shop';
import { useRouter } from '@/i18n/routing';
import { api } from '@/lib/api';
import { useUi } from '@/store/shop';

export function DeleteDesign({ id }: { id: string }) {
  const t = useTranslations('account');
  const router = useRouter();
  const toast = useUi((s) => s.toast);
  const onError = useToastError();
  const remove = useMutation({
    mutationFn: () => api(`/api/account/designs/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast(t('deleted'));
      router.refresh();
    },
    onError,
  });
  return <button type="button" disabled={remove.isPending} onClick={() => remove.mutate()} className="link-line py-1 text-muted">{t('delete')}</button>;
}
