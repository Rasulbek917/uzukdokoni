import { z } from 'zod';
import { pick } from './locale';
import { formatPrice } from './money';
import { formatSize } from './product-kind';
import { GEM_CODES, METAL_CODES, STONE_SHAPES } from './ring-look';

/*
 * Admin paneldagi oddiy bo'limlar shu yerda tavsiflanadi: forma, server tekshiruvi va ro'yxat bitta tavsifdan yig'iladi.
 * Yangi maydon qo'shish uchun shu faylga bitta qator yozish kifoya.
 */
export interface Option {
  value: string;
  label: string;
}
export interface FieldDef {
  name: string;
  label: string;
  type: 'text' | 'slug' | 'localized' | 'number' | 'money' | 'bool' | 'select' | 'multi' | 'image' | 'glb' | 'color' | 'date' | 'href' | 'prices';
  required?: boolean;
  hint?: string;
  long?: boolean;
  /** Bazadagi butun son = kiritilgan qiymat × scale (masalan, mm → µm) */
  scale?: number;
  unit?: string;
  min?: number;
  max?: number;
  options?: Option[] | 'categories';
  initial?: unknown;
}
export type Values = Record<string, unknown>;
export interface ResourceDef {
  title: string;
  add: string;
  lead?: string;
  model: 'category' | 'collection' | 'banner' | 'promotion' | 'store' | 'coupon' | 'ringModel' | 'metal' | 'goldPurity' | 'gemstone' | 'ringSize';
  fields: FieldDef[];
  sortable?: boolean;
  orderBy?: Record<string, 'asc' | 'desc'>;
  row: (item: Values) => { title: string; sub?: string; image?: string | null; hex?: string };
  check?: (values: Values) => [field: string, message: string] | null;
}

const active: FieldDef = { name: 'active', label: 'Saytda ko‘rinadi', type: 'bool', initial: true };
const slug: FieldDef = { name: 'slug', label: 'Havola nomi', type: 'slug', required: true, hint: 'Lotin harflari, raqam va chiziqcha: nikoh-uzuklari' };
const uz = (value: unknown) => pick(value, 'uz');
export const SHAPE_NAMES: Record<(typeof STONE_SHAPES)[number], string> = { ROUND: 'Dumaloq', OVAL: 'Oval', PRINCESS: 'Princess', EMERALD: 'Emerald', HEART: 'Yurak', PEAR: 'Nok', CUSHION: 'Cushion' };
export const SHAPE_OPTIONS: Option[] = STONE_SHAPES.map((value) => ({ value, label: SHAPE_NAMES[value] }));
const GEM_NAMES: Record<(typeof GEM_CODES)[number], string> = { DIAMOND: 'Brilliant', EMERALD: 'Zumrad', SAPPHIRE: 'Safir', RUBY: 'Yoqut', ZIRCONIA: 'Sirkoniy' };

export const RESOURCES = {
  categories: {
    title: 'Kategoriyalar', add: 'Kategoriya qo‘shish', model: 'category', sortable: true,
    lead: 'Yangi kategoriya bosh sahifa, menyu va filtrda darhol paydo bo‘ladi.',
    fields: [
      { name: 'name', label: 'Nomi', type: 'localized', required: true }, slug,
      { name: 'description', label: 'Tavsif', type: 'localized', long: true },
      { name: 'image', label: 'Rasm', type: 'image' },
      { name: 'parentId', label: 'Yuqori kategoriya', type: 'select', options: 'categories', hint: 'Bo‘sh qoldirilsa, asosiy kategoriya bo‘ladi' },
      { name: 'href', label: 'Boshqa manzil', type: 'href', hint: 'Faqat katalogdan boshqa sahifaga olib borsa: /custom-ring' },
      active, { name: 'showInNav', label: 'Menyuda ko‘rinadi', type: 'bool' }, { name: 'showOnHome', label: 'Bosh sahifada ko‘rinadi', type: 'bool', initial: true },
    ],
    row: (i) => ({ title: uz(i.name), sub: `/${String(i.slug)}${i.showInNav ? ' · menyuda' : ''}${i.parentId ? ' · ichki' : ''}`, image: i.image as string }),
  },
  collections: {
    title: 'Kolleksiyalar', add: 'Kolleksiya qo‘shish', model: 'collection', sortable: true,
    fields: [
      { name: 'name', label: 'Nomi', type: 'text', required: true }, slug,
      { name: 'tagline', label: 'Qisqa matn', type: 'localized', required: true }, { name: 'description', label: 'Tavsif', type: 'localized', long: true, required: true },
      { name: 'image', label: 'Rasm', type: 'image' }, active,
    ],
    row: (i) => ({ title: String(i.name), sub: uz(i.tagline), image: i.image as string }),
  },
  banners: {
    title: 'Bannerlar', add: 'Banner qo‘shish', model: 'banner', sortable: true, lead: 'Bosh sahifadagi katta slayder va aksiya bannerlari.',
    fields: [
      { name: 'placement', label: 'Joyi', type: 'select', required: true, initial: 'HERO', options: [{ value: 'HERO', label: 'Bosh slayder' }, { value: 'PROMO', label: 'Aksiya bloki' }] },
      { name: 'title', label: 'Sarlavha', type: 'localized', required: true }, { name: 'subtitle', label: 'Matn', type: 'localized', required: true },
      { name: 'button', label: 'Tugma', type: 'localized', required: true }, { name: 'href', label: 'Tugma havolasi', type: 'href', required: true },
      { name: 'image', label: 'Kompyuter uchun rasm', type: 'image', required: true, hint: 'Kengligi kamida 1920 px, matn turadigan chap tomoni sokin bo‘lsin' },
      { name: 'imageMobile', label: 'Telefon uchun rasm', type: 'image', hint: 'Tik rasm, 900 × 1200 px atrofida' },
      { name: 'tone', label: 'Matn rangi', type: 'select', required: true, initial: 'DARK', options: [{ value: 'DARK', label: 'Qora (och rasm uchun)' }, { value: 'LIGHT', label: 'Oq (to‘q rasm uchun)' }] }, active,
    ],
    row: (i) => ({ title: uz(i.title), sub: i.placement === 'HERO' ? 'Bosh slayder' : 'Aksiya bloki', image: i.image as string }),
  },
  promotions: {
    title: 'E’lonlar', add: 'E’lon qo‘shish', model: 'promotion', sortable: true, lead: 'Saytning eng yuqori chizig‘ida almashib turadi.',
    fields: [
      { name: 'text', label: 'Matn', type: 'localized', required: true }, { name: 'href', label: 'Havola', type: 'href' },
      { name: 'startsAt', label: 'Boshlanishi', type: 'date' }, { name: 'endsAt', label: 'Tugashi', type: 'date' }, active,
    ],
    row: (i) => ({ title: uz(i.text), sub: (i.href as string) ?? '' }),
  },
  coupons: {
    title: 'Promokodlar', add: 'Promokod qo‘shish', model: 'coupon', orderBy: { createdAt: 'desc' },
    fields: [
      { name: 'code', label: 'Kod', type: 'text', required: true, hint: 'Bosh harflarda saqlanadi' },
      { name: 'type', label: 'Turi', type: 'select', required: true, initial: 'PERCENT', options: [{ value: 'PERCENT', label: 'Foiz' }, { value: 'FIXED', label: 'So‘m' }] },
      { name: 'value', label: 'Qiymati', type: 'number', required: true, min: 1, max: 2_000_000_000, hint: 'Foizda 1–90, so‘mda summa' },
      { name: 'minSubtotal', label: 'Eng kam xarid', type: 'money', required: true, initial: 0 }, { name: 'maxDiscount', label: 'Eng ko‘p chegirma', type: 'money' },
      { name: 'usageLimit', label: 'Necha marta ishlatiladi', type: 'number', min: 1, hint: 'Bo‘sh — cheklanmagan' },
      { name: 'startsAt', label: 'Boshlanishi', type: 'date' }, { name: 'endsAt', label: 'Tugashi', type: 'date' }, { ...active, label: 'Ishlaydi' },
    ],
    check: (v) => (v.type === 'PERCENT' && Number(v.value) > 90 ? ['value', 'validation'] : null),
    row: (i) => ({ title: String(i.code), sub: `${i.type === 'PERCENT' ? `${String(i.value)}%` : formatPrice(Number(i.value))} · ${String(i.usedCount)} marta ishlatilgan` }),
  },
  stores: {
    title: 'Do‘konlar', add: 'Do‘kon qo‘shish', model: 'store', sortable: true,
    fields: [
      { name: 'name', label: 'Nomi', type: 'localized', required: true }, { name: 'address', label: 'Manzil', type: 'localized', required: true }, { name: 'landmark', label: 'Mo‘ljal', type: 'localized' },
      { name: 'hours', label: 'Ish vaqti', type: 'localized', required: true }, { name: 'phone', label: 'Telefon', type: 'text', required: true, hint: '+998710000000' },
      { name: 'mapUrl', label: 'Xarita havolasi', type: 'href' }, { name: 'pickup', label: 'Olib ketish mumkin', type: 'bool', initial: true }, active,
    ],
    row: (i) => ({ title: uz(i.name), sub: uz(i.address) }),
  },
  'ring-models': {
    title: 'Uzuk modellari', add: 'Model qo‘shish', model: 'ringModel', sortable: true, lead: 'Konstruktordagi modellar. GLB yuklansa, dasturiy 3D o‘rniga shu fayl ko‘rsatiladi.',
    fields: [
      { name: 'name', label: 'Nomi', type: 'localized', required: true }, slug, { name: 'description', label: 'Tavsif', type: 'localized' }, { name: 'image', label: 'Rasm', type: 'image' },
      { name: 'glbUrl', label: '3D model (GLB)', type: 'glb', hint: 'Ixtiyoriy. GLB tosh shakli, en va gravyuraga qarab o‘zgarmaydi.' },
      { name: 'shape', label: 'Tuzilishi', type: 'select', required: true, initial: 'SOLITAIRE', options: [{ value: 'PLAIN', label: 'Toshsiz halqa' }, { value: 'SOLITAIRE', label: 'Bitta tosh, changakli' }, { value: 'HALO', label: 'Halo' }, { value: 'BEZEL', label: 'Gardishli tosh' }, { value: 'ETERNITY', label: 'Eternity' }] },
      { name: 'pattern', label: 'Naqsh', type: 'select', options: [{ value: 'islimi', label: 'Islimiy' }, { value: 'girih', label: 'Girih' }, { value: 'hammered', label: 'Bolg‘alangan' }] },
      { name: 'milgrain', label: 'Donador hoshiya', type: 'bool' }, { name: 'pave', label: 'Brilliant yo‘lakcha', type: 'bool' }, { name: 'sideStones', label: 'Yon toshlar', type: 'bool' },
      { name: 'baseWeightMg', label: 'Asosiy vazn', type: 'number', scale: 1000, unit: 'g', required: true, min: 100, max: 100_000, initial: 2500, hint: '17-o‘lcham, eng ingichka halqa uchun' },
      { name: 'widthStepMg', label: 'Har 1 mm enga qo‘shiladi', type: 'number', scale: 1000, unit: 'g', required: true, min: 0, max: 20_000, initial: 950 },
      { name: 'minWidthUm', label: 'Eng kichik en', type: 'number', scale: 1000, unit: 'mm', required: true, min: 1000, max: 12_000, initial: 2000 },
      { name: 'maxWidthUm', label: 'Eng katta en', type: 'number', scale: 1000, unit: 'mm', required: true, min: 1000, max: 12_000, initial: 4000 },
      { name: 'laborPrice', label: 'Ish haqi', type: 'money', required: true, initial: 1_000_000 }, { name: 'designPrice', label: 'Dizayn narxi', type: 'money', required: true, initial: 0 },
      { name: 'stoneShapes', label: 'Mos tosh shakllari', type: 'multi', options: SHAPE_OPTIONS }, { name: 'gemstones', label: 'Mos toshlar', type: 'multi', options: GEM_CODES.map((value) => ({ value, label: GEM_NAMES[value] })) },
      { name: 'minMilliCt', label: 'Eng kichik karat', type: 'number', scale: 1000, unit: 'ct', required: true, min: 0, max: 10_000, initial: 100 },
      { name: 'maxMilliCt', label: 'Eng katta karat', type: 'number', scale: 1000, unit: 'ct', required: true, min: 0, max: 10_000, initial: 2000 }, active,
    ],
    check: (v) =>
      Number(v.maxWidthUm) < Number(v.minWidthUm) || Number(v.minWidthUm) % 500 || Number(v.maxWidthUm) % 500 ? ['maxWidthUm', 'widthRange']
      : Number(v.maxMilliCt) < Number(v.minMilliCt) ? ['maxMilliCt', 'validation']
      : v.shape !== 'PLAIN' && !((v.gemstones as string[]).length && (v.stoneShapes as string[]).length) ? ['gemstones', 'required'] : null,
    row: (i) => ({ title: uz(i.name), sub: `Ish haqi ${formatPrice(Number(i.laborPrice))}${i.glbUrl ? ' · GLB' : ''}`, image: i.image as string }),
  },
  metals: {
    title: 'Metallar', add: 'Metall qo‘shish', model: 'metal', sortable: true,
    fields: [
      { name: 'name', label: 'Nomi', type: 'localized', required: true }, { name: 'code', label: 'Kod', type: 'text', required: true, hint: `Konstruktor 3D’da ${METAL_CODES.join(', ')} kodlarini taniydi` },
      { name: 'hex', label: 'Rang', type: 'color', required: true, initial: '#d9b36c' }, { name: 'hexAccent', label: 'Ikkinchi rang', type: 'color', hint: 'Ikki xil oltin uchun' },
      { name: 'configurable', label: 'Konstruktorda tanlanadi', type: 'bool' }, active,
    ],
    check: (v) => (v.configurable && !METAL_CODES.some((code) => code === v.code) ? ['code', 'metalCode'] : null),
    row: (i) => ({ title: uz(i.name), sub: `${String(i.code)}${i.configurable ? ' · konstruktorda' : ''}`, hex: String(i.hex) }),
  },
  purities: {
    title: 'Oltin narxi', add: 'Proba qo‘shish', model: 'goldPurity', orderBy: { value: 'asc' }, lead: 'Konstruktor narxni shu yerdagi 1 gramm narxidan hisoblaydi. Tayyor mahsulotlar narxi o‘zgarmaydi.',
    fields: [
      { name: 'value', label: 'Proba', type: 'number', required: true, min: 375, max: 999, initial: 585 }, { name: 'pricePerGram', label: '1 gramm narxi', type: 'money', required: true, min: 1 },
      { name: 'densityMilli', label: 'Vazn koeffitsiyenti', type: 'number', scale: 1000, required: true, min: 500, max: 2000, initial: 1000, hint: '585 uchun 1; 750 zichroq, shuning uchun 1,14 atrofida' }, active,
    ],
    row: (i) => ({ title: String(i.value), sub: `${formatPrice(Number(i.pricePerGram))} / g` }),
  },
  gemstones: {
    title: 'Toshlar', add: 'Tosh qo‘shish', model: 'gemstone', sortable: true, lead: 'Har bir tosh uchun konstruktorda chiqadigan karatlar va narxlari.',
    fields: [
      { name: 'name', label: 'Nomi', type: 'localized', required: true }, { name: 'code', label: 'Kod', type: 'text', required: true, hint: `Konstruktor 3D’da ${GEM_CODES.join(', ')} kodlarini taniydi` },
      { name: 'hex', label: 'Rang', type: 'color', required: true, initial: '#ffffff' }, { name: 'prices', label: 'Karat narxlari', type: 'prices', initial: [] }, active,
    ],
    row: (i) => ({ title: uz(i.name), sub: `${String(i.code)} · ${(i.prices as unknown[] | undefined)?.length ?? 0} ta karat narxi`, hex: String(i.hex) }),
  },
  sizes: {
    title: 'O‘lchamlar', add: 'O‘lcham qo‘shish', model: 'ringSize', orderBy: { value: 'asc' },
    fields: [{ name: 'value', label: 'O‘lcham', type: 'number', scale: 10, required: true, min: 120, max: 900, hint: 'Uzuk uchun ichki diametr (mm), bilaguzuk va zanjir uchun uzunlik (sm)' }, active],
    row: (i) => ({ title: formatSize(Number(i.value), 'uz') }),
  },
} satisfies Record<string, ResourceDef>;

export type ResourceKey = keyof typeof RESOURCES;
export const isResource = (key: string): key is ResourceKey => Object.hasOwn(RESOURCES, key);
export const resourceOf = (key: ResourceKey): ResourceDef => RESOURCES[key];

export const pathSchema = z.string().trim().max(500).regex(/^(\/(?!\/)|https:\/\/)/, 'badLink');
export const slugSchema = z.string().trim().min(2, 'required').max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'slug');

function schemaOf(field: FieldDef): z.ZodType {
  const optional = (schema: z.ZodType<string>) => (field.required ? schema : z.union([z.literal('').transform(() => null), z.null(), schema]));
  switch (field.type) {
    case 'slug': return slugSchema;
    case 'text': return optional(z.string().trim().min(1, 'required').max(200, 'tooLong'));
    case 'image': case 'glb': case 'href': return optional(z.string().min(1, 'required').pipe(pathSchema));
    case 'color': return optional(z.string().regex(/^#[0-9a-f]{6}$/i, 'validation'));
    case 'bool': return z.boolean();
    case 'localized': {
      const text = z.string().trim().max(field.long ? 8000 : 400, 'tooLong');
      const schema = z.object({ uz: field.required ? text.min(1, 'required') : text, ru: text, en: text });
      return field.required ? schema : schema.nullable().transform((value) => (value && (value.uz || value.ru || value.en) ? value : null));
    }
    case 'money': case 'number': {
      const schema = z.number({ error: 'required' }).int('validation').min(field.min ?? 0, 'validation').max(field.max ?? 100_000_000_000, 'validation');
      return field.required ? schema : schema.nullable();
    }
    case 'date': return z.union([z.null(), z.literal('').transform(() => null), z.iso.datetime({ offset: true }).transform((value) => new Date(value))]);
    case 'select': {
      const schema = Array.isArray(field.options) ? z.enum(field.options.map((o) => o.value)) : z.string().min(1).max(40);
      return field.required ? schema : z.union([z.literal('').transform(() => null), z.null(), schema]);
    }
    case 'multi': return z.array(Array.isArray(field.options) ? z.enum(field.options.map((o) => o.value)) : z.string()).max(50);
    case 'prices': return z.array(z.object({ milliCt: z.number().int().min(10).max(10_000), price: z.number().int().min(0) })).max(60).refine((rows) => new Set(rows.map((r) => r.milliCt)).size === rows.length, 'duplicate');
  }
}

export function resourceSchema(key: ResourceKey) {
  const { fields, check } = resourceOf(key);
  return z.object(Object.fromEntries(fields.map((field) => [field.name, schemaOf(field)]))).superRefine((values, ctx) => {
    const problem = check?.(values);
    if (problem) ctx.addIssue({ code: 'custom', path: [problem[0]], message: problem[1] });
  });
}

export function blankValues(fields: FieldDef[]): Values {
  const empty = (field: FieldDef) => {
    if (field.type === 'localized') return { uz: '', ru: '', en: '' };
    if (field.type === 'bool') return false;
    if (field.type === 'multi' || field.type === 'prices') return [];
    return field.type === 'number' || field.type === 'money' || field.type === 'date' ? null : '';
  };
  return Object.fromEntries(fields.map((field) => [field.name, field.initial ?? empty(field)]));
}
