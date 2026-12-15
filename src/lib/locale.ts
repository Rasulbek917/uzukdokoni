export const LOCALES = ['uz', 'ru', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

/** Bazadagi tarjima qilinadigan matn. */
export interface Localized {
  uz: string;
  ru: string;
  en: string;
}

/** Tarjimasi kiritilmagan bo'lsa, o'zbekcha matn ko'rsatiladi. */
export function pick(value: unknown, locale: string): string {
  if (!value || typeof value !== 'object') return '';
  const texts = value as Partial<Localized>;
  return texts[locale as Locale] || texts.uz || '';
}

const MONTHS: Record<Locale, string[]> = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

const parts = (date: Date | string) => {
  // Toshkent vaqti (UTC+5), yozgi vaqt yo'q
  const at = new Date(new Date(date).getTime() + 5 * 3600_000);
  return { day: at.getUTCDate(), month: at.getUTCMonth(), year: at.getUTCFullYear(), time: at.toISOString().slice(11, 16) };
};

export function formatDate(date: Date | string, locale: Locale = 'uz', withTime = false): string {
  const { day, month, year, time } = parts(date);
  const text =
    locale === 'uz' ? `${day}-${MONTHS.uz[month]}, ${year}` : `${day} ${MONTHS[locale][month]} ${year}`;
  return withTime ? `${text}, ${time}` : text;
}
