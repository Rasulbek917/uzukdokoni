import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { AccountNav } from '@/components/account/account-nav';
import { redirect } from '@/i18n/routing';
import type { Locale } from '@/lib/locale';
import { db } from '@/server/db';
import { currentUser } from '@/server/session';

type Props = { children: ReactNode; params: Promise<{ locale: string }> };
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: 'nav' });
  return { title: t('account'), robots: { index: false } };
}

export default async function AccountLayout({ children, params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const user = await currentUser();
  if (!user) return redirect({ href: '/login', locale });
  const [t, unread] = await Promise.all([getTranslations('account'), db.notification.count({ where: { userId: user.id, readAt: null } })]);
  return (
    <div className="shell pt-8 md:pt-14">
      <h1 className="text-[2.5rem] md:text-[3.5rem]">{user.name ? t('hello', { name: user.name.split(' ')[0]! }) : t('helloNoName')}</h1>
      <div className="mt-8 grid gap-x-16 gap-y-8 md:mt-12 lg:grid-cols-[220px_minmax(0,1fr)]">
        <AccountNav unread={unread} staff={user.role !== 'CUSTOMER'} />
        <div className="min-h-[40vh] min-w-0">{children}</div>
      </div>
    </div>
  );
}
