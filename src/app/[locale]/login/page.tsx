import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import { redirect as redirectTo } from 'next/navigation';
import { LoginForm } from '@/components/account/login-form';
import { redirect } from '@/i18n/routing';
import type { Locale } from '@/lib/locale';
import { safeNext } from '@/lib/safe-next';
import { env } from '@/server/env';
import { otpAvailable } from '@/server/otp';
import { currentUser } from '@/server/session';
import { telegramAvailable } from '@/server/telegram';

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ next?: string; error?: string }> };
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'login' });
  return { title: t('title'), robots: { index: false } };
}

export default async function LoginPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { next, error } = await searchParams;
  const target = safeNext(next, '/account');
  const panel = target.startsWith('/admin');
  const user = await currentUser();
  if (user) {
    const staff = user.role !== 'CUSTOMER';
    // Panel til yo'llaridan tashqarida turadi
    if (staff && (panel || target === '/account')) redirectTo(panel ? target : '/admin');
    const href = panel ? '/account' : target;
    redirect({ href: staff || user.onboardedAt ? href : `/welcome?next=${encodeURIComponent(href)}`, locale });
  }
  const t = await getTranslations('login');
  return (
    <div className="grid lg:min-h-[calc(100svh-11rem)] lg:grid-cols-2">
      <div className="relative bg-ivory max-lg:hidden"><Image src="/media/editorial/celeste.webp" alt="" fill priority sizes="50vw" className="object-cover" /></div>
      <div className="shell flex max-w-lg flex-col justify-center py-12 md:py-20">
        <h1 className="text-[2.5rem] md:text-[3.25rem]">{t('title')}</h1>
        <LoginForm target={target} telegram={telegramAvailable} otp={otpAvailable} google={env.google} failed={Boolean(error)} />
      </div>
    </div>
  );
}
