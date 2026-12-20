'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { signIn } from 'next-auth/react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';
import { Field, PhoneInput } from '@/components/ui/form';
import { useToastError, type Me } from '@/hooks/use-shop';
import { useRouter } from '@/i18n/routing';
import { api } from '@/lib/api';
import { formatPhone, normalizePhone } from '@/lib/phone';
import { CodeInput } from './code-input';
import { TelegramLogin } from './telegram-login';

type Method = 'telegram' | 'sms' | 'password';

/** Saytdagi yagona kirish oynasi: mijoz ham, xodim ham shu yerdan kiradi, keyin har kim o'z joyiga o'tadi. */
export function LoginForm({ target, telegram, otp, google, failed }: { target: string; telegram: boolean; otp: boolean; google: boolean; failed: boolean }) {
  const t = useTranslations('login');
  const locale = useLocale();
  const router = useRouter();
  const client = useQueryClient();
  const [method, setMethod] = useState<Method>(telegram ? 'telegram' : otp ? 'sms' : 'password');

  const done = async () => {
    const me = await client.fetchQuery({ queryKey: ['me'], queryFn: () => api<Me>('/api/me'), staleTime: 0 });
    const panel = target.startsWith('/admin');
    if (me.user?.staff && (panel || target === '/account')) return location.assign(panel ? target : '/admin');
    const next = panel ? '/account' : target;
    router.replace(me.user?.onboarded || me.user?.staff ? next : `/welcome?next=${encodeURIComponent(next)}`);
    router.refresh();
  };

  const methods: [Method, boolean, string][] = [['telegram', telegram, t('byTelegram')], ['sms', otp, t('bySms')], ['password', true, t('byPassword')]];
  const others = methods.filter(([key, on]) => on && key !== method);
  const back = `${locale === 'uz' ? '' : `/${locale}`}/login?next=${encodeURIComponent(target)}`;
  return (
    <div className="mt-4">
      {failed && <p role="alert" className="mb-5 text-danger">{t('failed')}</p>}
      <p className="mb-8 text-muted">{t(method === 'telegram' ? 'tgText' : method === 'sms' ? 'text' : 'passwordText')}</p>
      {method === 'telegram' && <TelegramLogin onDone={done} />}
      {method === 'sms' && <SmsLogin onDone={done} />}
      {method === 'password' && <PasswordLogin onDone={done} />}
      {(others.length > 0 || google) && (
        <>
          <p className="mt-9 mb-5 flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{t('or')}</p>
          <div className="grid gap-2.5">
            {others.map(([key, , label]) => <Other key={key} onClick={() => setMethod(key)}>{label}</Other>)}
            {google && <Other onClick={() => void signIn('google', { redirectTo: back })}>{t('google')}</Other>}
          </div>
        </>
      )}
    </div>
  );
}

const Other = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => <button type="button" onClick={onClick} className="btn btn-line w-full">{children}</button>;

const WAIT = 45;
function SmsLogin({ onDone }: { onDone: () => Promise<void> }) {
  const t = useTranslations('login');
  const fields = useTranslations('checkout');
  const toastError = useToastError();
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const request = useMutation({
    mutationFn: (value: string) => api<{ devCode?: string }>('/api/otp', { json: { phone: value } }),
    onSuccess: (data, value) => {
      setSentTo(value);
      setDevCode(data.devCode);
      setWait(WAIT);
      setCode('');
      setError(null);
    },
    onError: toastError,
  });
  const login = useMutation({
    mutationFn: async (value: string) => {
      const result = await signIn('otp', { phone: sentTo, code: value, redirect: false });
      if (result?.error) throw new Error(result.error);
    },
    onSuccess: onDone,
    onError: () => {
      setError(t('wrongCode'));
      setCode('');
    },
  });

  if (sentTo === null)
    return (
      <form
        noValidate className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          const value = normalizePhone(phone);
          if (!value) return setError('phone');
          setError(null);
          request.mutate(value);
        }}
      >
        <Field label={fields('phone')} error={error ?? undefined}>{(props) => <PhoneInput {...props} value={phone} onChange={setPhone} />}</Field>
        <button disabled={request.isPending} className="btn btn-solid w-full">{t('send')}</button>
      </form>
    );
  return (
    <form noValidate className="space-y-5" onSubmit={(event) => { event.preventDefault(); if (code.length === 6) login.mutate(code); }}>
      <p className="text-muted">{t('sentTo', { phone: formatPhone(sentTo) })}. <button type="button" onClick={() => { setSentTo(null); setError(null); }} className="text-ink underline underline-offset-4">{t('change')}</button></p>
      {devCode && <p data-testid="dev-code" className="border border-dashed border-gold px-4 py-3 text-sm text-gold-dark tabular-nums">{t('dev', { code: devCode })}</p>}
      <CodeInput label={t('code')} value={code} error={error} busy={login.isPending} onChange={(value) => { setCode(value); setError(null); }} onFull={(value) => login.mutate(value)} />
      <button disabled={code.length < 6 || login.isPending || login.isSuccess} className="btn btn-solid w-full">{t('submit')}</button>
      <button type="button" disabled={wait > 0 || request.isPending} onClick={() => request.mutate(sentTo)} className="link-line mx-auto block text-sm text-muted tabular-nums">{wait ? t('resendIn', { seconds: wait }) : t('resend')}</button>
    </form>
  );
}

function PasswordLogin({ onDone }: { onDone: () => Promise<void> }) {
  const t = useTranslations('login');
  const login = useMutation({
    mutationFn: async (form: FormData) => {
      const result = await signIn('staff', { redirect: false, login: form.get('login'), password: form.get('password') });
      // CredentialsSignin: login/parol yoki urinishlar; boshqasi (Configuration): server sozlamasi yoki baza
      if (result?.error) throw new Error(result.error === 'CredentialsSignin' ? (result.code === 'too_many' ? 'tooMany' : 'wrongPassword') : 'authServer');
    },
    onSuccess: onDone,
  });
  return (
    <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); login.mutate(new FormData(event.currentTarget)); }}>
      <Field label={t('loginField')}>{(props) => <input {...props} name="login" required autoComplete="username" autoCapitalize="none" className="field" />}</Field>
      <Field label={t('password')} error={login.error?.message}>{(props) => <input {...props} name="password" type="password" required autoComplete="current-password" className="field" />}</Field>
      <button disabled={login.isPending || login.isSuccess} className="btn btn-solid w-full">{t('submit')}</button>
    </form>
  );
}
