'use client';
import { signIn } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Field } from '@/components/ui/form';
import { useToastError } from '@/hooks/use-shop';
import { api, ClientError } from '@/lib/api';
import { minPassword } from '@/lib/credentials';
import { formatPhone } from '@/lib/phone';
import { useUi } from '@/store/shop';

interface Props { email: string; phone: string | null; staff: boolean; hasPassword: boolean; emailFixed: boolean; needsCurrent: boolean }
type Errors = Partial<Record<'email' | 'currentPassword' | 'newPassword' | 'repeat', string>>;

/** Login va parolni almashtirish: kabinetda ham, admin sozlamalarida ham shu forma. */
export function CredentialsForm({ email: initialEmail, phone, staff, hasPassword, emailFixed, needsCurrent }: Props) {
  const t = useTranslations('credentials');
  const router = useRouter();
  const toast = useUi((s) => s.toast);
  const onError = useToastError();
  const [email, setEmail] = useState(initialEmail);
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [repeat, setRepeat] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const changed = email.trim().toLowerCase() !== initialEmail || Boolean(newPassword) || Boolean(repeat);

  // Admin panelda QueryClientProvider yo'q: forma ikkala joyda ham ishlashi uchun oddiy holat bilan
  const save = async () => {
    setBusy(true);
    try {
      const result = await api<{ login: string | null; passwordChanged: boolean }>('/api/account/credentials', { method: 'PATCH', json: { email: email.trim(), currentPassword, newPassword } });
      // Parol almashsa hamma seanslar yopiladi: shu qurilma yangi parol bilan darhol qayta kiradi
      if (result.passwordChanged) {
        const again = await signIn('staff', { redirect: false, login: result.login, password: newPassword });
        if (again?.error) router.push('/login');
      }
      setCurrent(''); setNew(''); setRepeat('');
      toast(t(result.passwordChanged ? 'passwordSaved' : 'loginSaved'));
      router.refresh();
    } catch (error) {
      const details = error instanceof ClientError && Array.isArray(error.details) ? (error.details as { path: keyof Errors; message: string }[]) : [];
      setErrors(Object.fromEntries(details.map(({ path, message }) => [path, message])));
      onError(error);
    } finally {
      setBusy(false);
    }
  };

  const validate = (): Errors => ({
    ...(email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim()) && { email: 'email' }),
    ...(needsCurrent && !currentPassword && { currentPassword: 'required' }),
    ...((newPassword || repeat) && newPassword.length < minPassword(staff) && { newPassword: staff ? 'password' : 'passwordShort' }),
    ...(newPassword !== repeat && { repeat: 'passwordRepeat' }),
  });

  return (
    <form
      noValidate className="max-w-md space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        const found = validate();
        setErrors(found);
        if (!Object.keys(found).length) void save();
      }}
    >
      <Field label={t('login')} error={errors.email} hint={emailFixed ? t('googleHint') : phone ? t('phoneHint', { phone: formatPhone(phone) }) : undefined}>
        {(props) => <input {...props} type="email" value={email} readOnly={emailFixed} onChange={(event) => setEmail(event.target.value)} autoComplete="username" autoCapitalize="none" className={emailFixed ? 'field bg-cream text-muted' : 'field'} />}
      </Field>
      {needsCurrent && <Field label={t('current')} error={errors.currentPassword} hint={phone ? t('forgot') : undefined}>{(props) => <input {...props} type="password" value={currentPassword} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" className="field" />}</Field>}
      <Field label={t(hasPassword ? 'new' : 'first')} error={errors.newPassword} hint={t(hasPassword ? 'newHint' : 'firstHint', { count: minPassword(staff) })}>{(props) => <input {...props} type="password" value={newPassword} onChange={(event) => setNew(event.target.value)} autoComplete="new-password" className="field" />}</Field>
      <Field label={t('repeat')} error={errors.repeat}>{(props) => <input {...props} type="password" value={repeat} onChange={(event) => setRepeat(event.target.value)} autoComplete="new-password" className="field" />}</Field>
      <button disabled={busy || !changed} className="btn btn-solid">{t('save')}</button>
    </form>
  );
}
