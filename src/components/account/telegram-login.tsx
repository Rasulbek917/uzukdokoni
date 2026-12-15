'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Send } from 'lucide-react';
import { signIn } from 'next-auth/react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { PhoneInput } from '@/components/ui/form';
import { useToastError } from '@/hooks/use-shop';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { normalizePhone } from '@/lib/phone';
import { CodeInput } from './code-input';

interface Ticket {
  secret: string;
  url: string | null;
  qr: string | null;
  start: string | null;
  expiresAt: number;
}
const KEY = 'rl-telegram-login';
const stored = (): Ticket | null => {
  try {
    const ticket = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Ticket | null;
    return ticket && ticket.expiresAt > Date.now() + 60_000 ? ticket : null;
  } catch {
    return null;
  }
};

export function TelegramLogin({ onDone }: { onDone: () => Promise<void> }) {
  const t = useTranslations('login');
  const errors = useTranslations('errors');
  const locale = useLocale();
  const client = useQueryClient();
  const toastError = useToastError();
  const [pressed, setPressed] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Telegram ilovasidan qaytganda telefon sahifani qayta yuklashi mumkin: urinish shu varaqda saqlanib turadi
  const ticket = useQuery({
    queryKey: ['telegram-ticket'], staleTime: Infinity, gcTime: 0, retry: 1,
    queryFn: async () => {
      const found = stored();
      if (found) return found;
      const fresh = await api<Ticket>('/api/telegram/start', { json: { locale } });
      sessionStorage.setItem(KEY, JSON.stringify(fresh));
      return fresh;
    },
  });
  const { secret, url, qr, start } = ticket.data ?? { secret: '', url: null, qr: null, start: null };
  const renew = () => {
    sessionStorage.removeItem(KEY);
    setCode('');
    setError(null);
    setPressed(false);
    void client.resetQueries({ queryKey: ['telegram-ticket'] });
  };
  const status = useQuery({
    queryKey: ['telegram-status', secret], enabled: Boolean(secret), gcTime: 0, staleTime: 0,
    queryFn: async () => (await api<{ status: 'waiting' | 'opened' | 'sent' | 'expired' }>('/api/telegram/status', { json: { secret } })).status,
    refetchInterval: (query) => (query.state.data === 'sent' || query.state.data === 'expired' ? false : 2500),
  });
  const step = status.data === 'sent' ? 2 : status.data === 'opened' ? 1 : 0;

  const login = useMutation({
    mutationFn: async (value: string) => {
      const result = await signIn('telegram', { secret, code: value, redirect: false });
      if (result?.error) throw new Error(result.error);
    },
    onSuccess: async () => {
      sessionStorage.removeItem(KEY);
      await onDone();
    },
    onError: () => {
      setError(t('wrongCode'));
      setCode('');
      void status.refetch();
    },
  });

  if (ticket.isError)
    return (
      <div>
        <p role="alert" className="text-sm text-danger">{errors('telegramFailed')}</p>
        <button type="button" onClick={() => void ticket.refetch()} className="btn btn-line btn-sm mt-4">{errors('retry')}</button>
      </div>
    );
  if (!ticket.data) return <div className="skeleton h-52" />;
  if (status.data === 'expired' && !login.isPending && !login.isSuccess)
    return (
      <div>
        <p role="status" className="text-sm text-muted">{t('tgExpired')}</p>
        <button type="button" onClick={renew} className="btn btn-solid mt-4 w-full">{t('tgAgain')}</button>
      </div>
    );

  return (
    <div className="space-y-6">
      {url ? (
        <div className="flex items-center gap-5">
          <a href={url} target="_blank" rel="noopener noreferrer" onClick={() => setPressed(true)} className="btn btn-solid flex-1"><Send size={17} strokeWidth={1.6} />{t('tgButton')}</a>
          {qr && <span role="img" aria-label={t('tgQr')} className="hidden h-28 w-28 shrink-0 border border-line bg-white p-2 lg:block [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />}
        </div>
      ) : (
        <TestBot start={start!} onSent={() => void status.refetch()} onError={(failure) => { toastError(failure); renew(); }} />
      )}
      <ol className="grid gap-3 text-sm">
        {[t('tgStep1'), t('tgStep2'), t('tgStep3')].map((label, index) => (
          <li key={label} aria-current={index === step ? 'step' : undefined} className={cn('flex items-center gap-3 transition-colors duration-200', index === step ? 'text-ink' : 'text-muted')}>
            <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs tabular-nums transition-colors duration-200', index < step ? 'border-gold-dark bg-gold-dark text-white' : index === step ? 'border-gold-dark text-gold-dark' : 'border-line-strong')}>
              {index < step ? <Check size={13} strokeWidth={2} /> : index + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>
      {(pressed || step > 0) && (
        <form className="animate-fade space-y-4" onSubmit={(event) => { event.preventDefault(); if (code.length === 6) login.mutate(code); }}>
          <CodeInput label={t('tgCode')} value={code} error={error} busy={login.isPending} onChange={(value) => { setCode(value); setError(null); }} onFull={(value) => login.mutate(value)} />
          <button disabled={code.length < 6 || login.isPending || login.isSuccess} className="btn btn-solid w-full">{t('submit')}</button>
        </form>
      )}
    </div>
  );
}

/** Bot tokeni yo'q ishlab chiqish muhiti: botdagi «Raqamni ulashish» o'rnini bosadi. */
function TestBot({ start, onSent, onError }: { start: string; onSent: () => void; onError: (error: Error) => void }) {
  const t = useTranslations('login');
  const [phone, setPhone] = useState('');
  const share = useMutation({ mutationFn: () => api<{ code: string }>('/api/telegram/test', { json: { start, phone } }), onSuccess: onSent, onError });
  return (
    <div className="border border-dashed border-gold p-4">
      <p className="text-sm text-gold-dark">{t('tgTest')}</p>
      {share.data ? (
        <p data-testid="dev-code" className="mt-3 font-medium tabular-nums">{t('tgTestCode', { code: share.data.code })}</p>
      ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <PhoneInput aria-label={t('tgTestPhone')} value={phone} onChange={setPhone} />
          <button type="button" disabled={!normalizePhone(phone) || share.isPending} onClick={() => share.mutate()} className="btn btn-line">{t('tgShare')}</button>
        </div>
      )}
    </div>
  );
}
