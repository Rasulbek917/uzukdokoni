import { getLocale } from 'next-intl/server';
import { IdentityCard } from '@/components/account/identity-card';
import { ProfileForm } from '@/components/account/profile-form';
import { formatDate, type Locale } from '@/lib/locale';
import { identityAvailable, readIdentity } from '@/server/identity';
import { currentUser } from '@/server/session';

export default async function ProfilePage() {
  const [user, locale] = await Promise.all([currentUser(), getLocale() as Promise<Locale>]);
  if (!user) return null;
  const identity = identityAvailable() ? await readIdentity(user.id) : null;
  const masked = identity && identity !== 'locked' ? identity.masked : null;
  const date = (day: string) => day && formatDate(`${day}T00:00:00+05:00`, locale);
  return (
    <div className="grid gap-14">
      <ProfileForm name={user.name ?? ''} email={user.email ?? ''} phone={user.phone} />
      {identityAvailable() && <IdentityCard masked={masked} locked={identity === 'locked'} dates={masked && { birthDate: date(masked.birthDate), issuedAt: date(masked.issuedAt) }} />}
    </div>
  );
}
