import { getLocale, getTranslations } from 'next-intl/server';
import { CredentialsForm } from '@/components/account/credentials-form';
import { IdentityCard } from '@/components/account/identity-card';
import { ProfileForm } from '@/components/account/profile-form';
import { formatDate, type Locale } from '@/lib/locale';
import { credentialsState } from '@/server/credentials';
import { identityAvailable, readIdentity } from '@/server/identity';
import { currentUser } from '@/server/session';

export default async function ProfilePage() {
  const [user, locale] = await Promise.all([currentUser(), getLocale() as Promise<Locale>]);
  if (!user) return null;
  const [identity, credentials, t] = await Promise.all([identityAvailable() ? readIdentity(user.id) : null, credentialsState(user.id), getTranslations('credentials')]);
  const masked = identity && identity !== 'locked' ? identity.masked : null;
  const date = (day: string) => day && formatDate(`${day}T00:00:00+05:00`, locale);
  return (
    <div className="grid gap-14">
      <ProfileForm name={user.name ?? ''} phone={user.phone} />
      <section aria-labelledby="credentials-title" className="border-t border-line pt-10">
        <h2 id="credentials-title" className="text-[1.75rem]">{t('title')}</h2>
        <p className="mt-2 mb-6 max-w-[60ch] text-sm text-muted">{t('text')}</p>
        <CredentialsForm key={credentials.email} {...credentials} />
      </section>
      {identityAvailable() && <IdentityCard masked={masked} locked={identity === 'locked'} dates={masked && { birthDate: date(masked.birthDate), issuedAt: date(masked.issuedAt) }} />}
    </div>
  );
}
