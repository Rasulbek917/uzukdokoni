'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useToastError } from '@/hooks/use-shop';
import { useRouter } from '@/i18n/routing';
import { api } from '@/lib/api';
import { IdentityForm } from './identity-form';

export function Welcome({ next }: { next: string }) {
  const t = useTranslations('identity');
  const router = useRouter();
  const client = useQueryClient();
  const toastError = useToastError();
  const leave = async () => {
    await client.invalidateQueries({ queryKey: ['me'] });
    router.replace(next);
    router.refresh();
  };
  const skip = useMutation({ mutationFn: () => api('/api/account/onboarded', { method: 'POST' }), onSuccess: leave, onError: toastError });
  return (
    <IdentityForm initial={{}} submit={t('continue')} onSaved={() => void leave()}>
      <button type="button" disabled={skip.isPending} onClick={() => skip.mutate()} className="link-line py-2 text-sm text-muted">{t('later')}</button>
    </IdentityForm>
  );
}
