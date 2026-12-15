import { ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Welcome } from '@/components/account/welcome';
import { redirect } from '@/i18n/routing';
import type { Locale } from '@/lib/locale';
import { formatPhone } from '@/lib/phone';
import { safeNext } from '@/lib/safe-next';
import { db } from '@/server/db';
import { identityAvailable } from '@/server/identity';
import { currentUser } from '@/server/session';

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ next?: string }> };
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'identity' });
  return { title: t('welcome'), robots: { index: false } };
}

/** Ro'yxatdan o'tgandan keyingi bitta qadam: pasport ma'lumoti yoki «Keyinroq». */
export default async function WelcomePage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const next = safeNext((await searchParams).next, '/account');
  const user = await currentUser();
  if (!user) return redirect({ href: '/login', locale });
  if (user.onboardedAt || !identityAvailable() || (await db.identity.count({ where: { userId: user.id } }))) return redirect({ href: next, locale });
  const t = await getTranslations('identity');
  return (
    <div className="shell max-w-3xl py-10 md:py-16">
      <h1 className="text-[2.5rem] md:text-[3.25rem]">{t('welcome')}</h1>
      <p className="mt-4 max-w-[60ch] text-muted">{user.phone ? t('welcomeText', { phone: formatPhone(user.phone) }) : t('welcomeNoPhone')}</p>
      <p className="mt-6 mb-9 flex gap-2.5 border-y border-line py-4 text-sm text-muted"><ShieldCheck size={18} strokeWidth={1.4} className="mt-0.5 shrink-0 text-gold-dark" />{t('safe')}</p>
      <Welcome next={next} />
    </div>
  );
}
