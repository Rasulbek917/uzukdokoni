import { formatDecimal } from './money';

export type ProductKind = 'ring' | 'bracelet' | 'necklace';

/** Uzuk bo'lmagan buyumlar kategoriyasidan taniladi; qolgan hammasi — uzuk. */
export const BRACELETS = 'bilaguzuklar';
export const NECKLACES = 'zanjir-kulon';
export const JEWEL_CATEGORIES: string[] = [BRACELETS, NECKLACES];
/** Bazada yo'q, umumiy bo'lim: bilaguzuk va zanjirlardan tashqari hamma narsa */
export const RINGS = 'uzuklar';
export const RINGS_HREF = `/catalog?category=${RINGS}`;

/** Bundan kattasi — marjon uzunligi: uzuk diametri ham, bilaguzuk ham bunga yetmaydi. */
export const MAX_RING_SIZE = 240;

export const kindOf = (categories: string[]): ProductKind =>
  categories.includes(BRACELETS) ? 'bracelet' : categories.includes(NECKLACES) ? 'necklace' : 'ring';

/** Uzuk: ichki diametr, mm. Bilaguzuk va zanjir: uzunlik, sm. Bazada ikkalasi ham 10 ga ko'paytirilgan. */
export const formatSize = (size: number, locale: string, kind: ProductKind = 'ring') => {
  const value = formatDecimal(size / 10, locale as 'uz');
  return kind === 'ring' && size <= MAX_RING_SIZE ? value : `${value} ${locale === 'uz' ? 'sm' : locale === 'ru' ? 'см' : 'cm'}`;
};
