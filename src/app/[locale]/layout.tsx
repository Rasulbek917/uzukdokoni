import type { Metadata, Viewport } from 'next';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { fontVariables } from '@/app/fonts';
import '@/app/globals.css';
import { CartDrawer } from '@/components/cart/cart-drawer';
import { Footer } from '@/components/layout/footer';
import { Header } from '@/components/layout/header';
import { BottomNav, MobileMenu } from '@/components/layout/mobile-nav';
import { Providers } from '@/components/layout/providers';
import { SiteAssistant } from '@/components/assistant/site-assistant';
import { TelegramMiniApp } from '@/components/layout/telegram-mini-app';
import { Toasts } from '@/components/layout/toasts';
import { QuickView } from '@/components/product/quick-view-lazy';
import { SearchOverlay } from '@/components/search/search-overlay';
import { routing } from '@/i18n/routing';
import { siteUrl } from '@/lib/seo';
import { aiProviders } from '@/server/ai';
import { getNavigation } from '@/server/content';

export const revalidate = 300;
export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));
export const viewport: Viewport = { themeColor: '#ffffff', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

type Props = { children: ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    metadataBase: new URL(siteUrl),
    title: { default: t('title'), template: '%s | ROYAL LUXURY' },
    description: t('description'),
    openGraph: { siteName: 'ROYAL LUXURY', type: 'website', locale: { uz: 'uz_UZ', ru: 'ru_RU', en: 'en_US' }[locale], images: ['/media/editorial/hero-1.webp'] },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [nav, providers] = await Promise.all([getNavigation(locale), aiProviders()]);
  return (
    <html lang={locale} className={fontVariables}>
      <body>
        <NextIntlClientProvider>
          <Providers>
            <Header nav={nav} />
            <main id="main" tabIndex={-1} className="page min-h-[60vh] outline-none">{children}</main>
            <Footer nav={nav} />
            <BottomNav />
            <MobileMenu nav={nav} />
            <CartDrawer />
            <SearchOverlay />
            <QuickView />
            <Toasts />
            <TelegramMiniApp />
            {providers.length > 0 && <SiteAssistant />}
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
