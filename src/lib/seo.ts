import { LOCALES, type Locale } from './locale';

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export const localePath = (path: string, locale: Locale) => (locale === 'uz' ? path : `/${locale}${path === '/' ? '' : path}`);

/** Kanonik manzil va boshqa tillardagi nusxalari. */
export const alternates = (path: string, locale: Locale) => ({
  canonical: localePath(path, locale),
  languages: { ...Object.fromEntries(LOCALES.map((l) => [l, localePath(path, l)])), 'x-default': path },
});

/** <script> ichida xavfsiz JSON-LD. */
export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, '\\u003c') });
