import type { Locale } from './locale';

const CURRENCY: Record<Locale, string> = { uz: 'so‘m', ru: 'сум', en: 'UZS' };

/** 4850000 → «4 850 000 so‘m». Intl'ga tayanmaydi: server va brauzerda matn bir xil chiqadi. */
export function formatPrice(amount: number | bigint, locale: Locale = 'uz'): string {
  return `${formatNumber(amount)}\u00a0${CURRENCY[locale]}`;
}

export function formatNumber(amount: number | bigint): string {
  return String(amount).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
}

/** 3.5 → «3,5» (uz, ru) yoki «3.5» (en); ortiqcha nollar tushib qoladi. */
export function formatDecimal(value: number, locale: string, digits = 2): string {
  return String(Number(value.toFixed(digits))).replace('.', locale === 'en' ? '.' : ',');
}
