import { describe, expect, it } from 'vitest';
import { productSchema } from '@/lib/admin-product';
import { RESOURCES, blankValues, resourceSchema } from '@/lib/admin-resources';
import { mergeItems } from '@/lib/cart-merge';
import { filterToParams, parseFilter } from '@/lib/catalog';
import { pick } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { checkoutSchema, NEXT_STATUS, ORDER_STATUSES } from '@/lib/order';
import { normalizePhone } from '@/lib/phone';
import { jsonLd } from '@/lib/seo';
import uz from '@/messages/uz.json';
import ru from '@/messages/ru.json';
import en from '@/messages/en.json';

const spaces = (text: string) => text.replace(/\s/g, ' ');

describe('narx va telefon', () => {
  it('so‘mni bo‘shliq bilan ajratadi', () => {
    expect(spaces(formatPrice(4_850_000))).toBe('4 850 000 so‘m');
    expect(spaces(formatPrice(4_850_000n))).toBe('4 850 000 so‘m');
  });
  it('O‘zbekiston raqamini bir ko‘rinishga keltiradi', () => {
    expect(normalizePhone('90 123 45 67')).toBe('+998901234567');
    expect(normalizePhone('+998 (90) 123-45-67')).toBe('+998901234567');
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('+7 999 123 45 67')).toBeNull();
  });
});

describe('katalog manzili', () => {
  it('filtr manzilga yozilib, o‘zgarmay qaytadi', () => {
    const query = 'category=nikoh&metal=YELLOW,WHITE&sort=priceAsc';
    const filter = parseFilter(new URLSearchParams(query));
    expect(parseFilter(filterToParams(filter))).toEqual(filter);
  });
  it('noto‘g‘ri qiymatlarni e’tiborsiz qoldiradi', () => {
    expect(parseFilter(new URLSearchParams('metal=PLASTIC&sort=drop&minPrice=abc'))).toEqual(parseFilter(new URLSearchParams()));
  });
});

describe('savat va buyurtma', () => {
  it('kirishda savatlar birlashadi, miqdor qo‘shilib ketmaydi', () => {
    expect(mergeItems([{ variantId: 'a', quantity: 1 }], [{ variantId: 'a', quantity: 3 }, { variantId: 'b', quantity: 1 }])).toEqual([{ variantId: 'a', quantity: 3 }, { variantId: 'b', quantity: 1 }]);
  });
  it('manzil faqat yetkazishda so‘raladi', () => {
    const base = { name: 'Aziza Karimova', phone: '901234567', storeId: 's1', region: '', district: '', street: '', landmark: '', comment: '', payment: 'CASH' };
    expect(checkoutSchema.safeParse({ ...base, delivery: 'PICKUP' }).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...base, delivery: 'COURIER' }).success).toBe(false);
  });
  it('yakunlangan buyurtma holati o‘zgarmaydi', () => {
    expect(NEXT_STATUS.DELIVERED).toEqual([]);
    expect(NEXT_STATUS.CANCELLED).toEqual([]);
    for (const status of ORDER_STATUSES) expect(NEXT_STATUS[status]).not.toContain(status);
  });
});

describe('tillar', () => {
  const keys = (value: object, prefix = ''): string[] => Object.entries(value).flatMap(([key, v]) => (typeof v === 'object' ? keys(v as object, `${prefix}${key}.`) : `${prefix}${key}`));
  it('uchala tilda kalitlar bir xil', () => {
    expect(keys(ru)).toEqual(keys(uz));
    expect(keys(en)).toEqual(keys(uz));
  });
  it('tarjima bo‘lmasa o‘zbekchasi chiqadi', () => expect(pick({ uz: 'Uzuk', ru: '', en: '' }, 'ru')).toBe('Uzuk'));
  it('JSON-LD skript yopa olmaydi', () => expect(jsonLd({ name: '</script>' }).__html).not.toContain('</script>'));
});

describe('admin tekshiruvlari', () => {
  const name = { uz: 'Uzuk', ru: '', en: '' };
  it('xavfli havolani qabul qilmaydi', () => {
    const banner = { ...blankValues(RESOURCES.banners.fields), title: name, subtitle: name, button: name, image: '/media/a.webp' };
    const ok = (href: string) => resourceSchema('banners').safeParse({ ...banner, href }).success;
    expect(ok('/catalog')).toBe(true);
    expect(ok('javascript:alert(1)')).toBe(false);
    expect(ok('//evil.example')).toBe(false);
  });
  it('karat narxlari takrorlanmaydi', () => {
    const gem = { ...blankValues(RESOURCES.gemstones.fields), name, code: 'RUBY' };
    expect(resourceSchema('gemstones').safeParse({ ...gem, prices: [{ milliCt: 500, price: 1 }, { milliCt: 500, price: 2 }] }).success).toBe(false);
  });
  it('rasmsiz yoki variantsiz mahsulot sotuvga chiqmaydi', () => {
    const empty = { uz: '', ru: '', en: '' };
    const draft = { slug: 'uzuk', sku: 'RL-1', name, description: empty, care: empty, status: 'DRAFT', gender: 'WOMEN', collectionId: null, gemstoneId: null, stoneShape: null, stoneMilliCt: null, bandWidthUm: null, isNew: false, isBestseller: false, isFeatured: false, seoTitle: empty, seoDescription: empty, categoryIds: [], variants: [], images: [], videos: [], frames: [], glbUrl: null };
    expect(productSchema.safeParse(draft).success).toBe(true);
    expect(productSchema.safeParse({ ...draft, status: 'ACTIVE' }).success).toBe(false);
  });
});
