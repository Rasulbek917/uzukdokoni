'use client';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useToastError } from '@/hooks/use-shop';
import { Link } from '@/i18n/routing';
import { api } from '@/lib/api';

export function SandboxPay({ token }: { token: string }) {
  const t = useTranslations('pay');
  const onError = useToastError();
  const send = useMutation({ mutationFn: (result: 'success' | 'fail') => api('/api/payments/sandbox', { json: { token, result } }), onError });
  return (
    <div className="grid gap-2.5">
      <p role="status" className="mb-3 text-gold-dark empty:hidden">{send.isSuccess && t(send.variables === 'success' ? 'done' : 'failed')}</p>
      {!send.isSuccess && (
        <>
          <button type="button" disabled={send.isPending} onClick={() => send.mutate('success')} className="btn btn-solid">{t('success')}</button>
          <button type="button" disabled={send.isPending} onClick={() => send.mutate('fail')} className="btn btn-line">{t('fail')}</button>
        </>
      )}
      <Link href={`/order/${token}?new=1`} className={send.isSuccess ? 'btn btn-solid' : 'link-line mx-auto mt-3 text-sm font-semibold'}>{t('back')}</Link>
    </div>
  );
}
