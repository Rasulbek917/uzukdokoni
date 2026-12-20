import { z } from 'zod';
import type { Localized } from './locale';
import { ENGRAVING_FONTS, GEM_CODES, METAL_CODES, PATTERNS, RING_SHAPES, STONE_SHAPES, type Pattern, type RingLook, type RingShape } from './ring-look';

/*
 * Konstruktorning yagona manbasi: mijozdagi jonli narx ham, serverdagi yakuniy narx ham shu
 * funksiyalar bilan hisoblanadi. Server bazadagi koeffitsiyentlarni qayta o'qiydi.
 */

export const ENGRAVING_MAX = 24;
export const CARATS = [100, 250, 500, 1000, 1500, 2000] as const;
/** Mijoz o'zi joylaydigan toshlar: o'lchamlari (karat × 1000), soni va har birini o'rnatish ishi */
export const EXTRA_CARATS = [20, 50, 100, 250, 500, 1000] as const;
export const EXTRA_MAX = 24;
export const EXTRA_SETTING_PRICE = 150_000;

export const ringConfigSchema = z.strictObject({
  model: z.string().min(1).max(40),
  /** Katalogdagi uzuk (mahsulot slug'i): shakli, naqshi va bezaklari shundan olinadi */
  base: z.string().min(1).max(120).nullish(),
  metal: z.enum(METAL_CODES),
  purity: z.number().int(),
  /** Ichki diametr × 10 (17,5 = 175) */
  size: z.number().int().min(140).max(240).multipleOf(5),
  /** Halqa eni, mikron */
  width: z.number().int().min(2000).max(6000).multipleOf(500),
  stone: z
    .strictObject({
      code: z.enum(GEM_CODES),
      shape: z.enum(STONE_SHAPES),
      milliCt: z.number().int(),
    })
    .nullable(),
  engraving: z
    .strictObject({
      kind: z.enum(['NAME', 'DATE', 'TEXT']),
      text: z
        .string()
        .trim()
        .min(1)
        .max(ENGRAVING_MAX)
        .regex(/^[\p{Script=Latin}\p{Script=Cyrillic}\d .,&+'’‘ʻ/♥∞-]+$/u),
      font: z.enum(ENGRAVING_FONTS),
    })
    .nullable(),
  /** Erkin ko'rinish (AI yoki mijoz shablonsiz chizgan): model faqat narx koeffitsiyentlari uchun */
  style: z
    .strictObject({
      shape: z.enum(RING_SHAPES),
      pattern: z.enum(PATTERNS).nullable(),
      milgrain: z.boolean(),
      pave: z.boolean(),
      sideStones: z.boolean(),
      accent: z.enum(METAL_CODES).nullable(),
    })
    .nullish(),
  extras: z
    .array(
      z.strictObject({
        code: z.enum(GEM_CODES),
        milliCt: z.number().int(),
        angle: z.number().min(-Math.PI).max(Math.PI),
        offset: z.number().min(-0.9).max(0.9),
      }),
    )
    .max(EXTRA_MAX)
    .optional(),
});
export type RingConfig = z.infer<typeof ringConfigSchema>;

export interface RingModelOption {
  slug: string;
  name: Localized;
  description: Localized | null;
  image: string | null;
  glbUrl: string | null;
  shape: RingShape;
  pattern: Pattern | null;
  milgrain: boolean;
  pave: boolean;
  sideStones: boolean;
  baseWeightMg: number;
  widthStepMg: number;
  minWidth: number;
  maxWidth: number;
  laborPrice: number;
  designPrice: number;
  stoneShapes: string[];
  gemstones: string[];
  minMilliCt: number;
  maxMilliCt: number;
}

/** Katalogdagi tayyor uzuk: konstruktorda shu ko'rinishdan boshlab o'zgartiriladi. */
export interface RingBase {
  slug: string;
  name: Localized;
  image: string | null;
  categories: string[];
  price: number;
  /** Narx koeffitsiyentlari olinadigan model */
  model: string;
  shape: RingShape;
  pattern: Pattern | null;
  milgrain: boolean;
  pave: boolean;
  sideStones: boolean;
  /** Model narxiga qo'shiladigan bezak ishi (pave, yon toshlar, naqsh) */
  extra: number;
  start: Pick<RingConfig, 'metal' | 'width' | 'stone'>;
}

export interface RingOptions {
  models: RingModelOption[];
  bases: RingBase[];
  metals: { code: string; name: Localized; hex: string }[];
  purities: { value: number; pricePerGram: number; densityMilli: number }[];
  gemstones: { code: string; name: Localized; hex: string; prices: { milliCt: number; price: number }[] }[];
  sizes: number[];
  engravingPrice: number;
  discountPct: number;
}

export interface RingQuote {
  weightMg: number;
  metal: number;
  stone: number;
  design: number;
  labor: number;
  engraving: number;
  discount: number;
  total: number;
}

const takesStone = (model: RingModelOption) => model.gemstones.length > 0;

/** Bezaklar uchun qo'shimcha zargar ishi (katalog narxlari bilan bir xil) */
export const DECOR_PRICES = { pave: 1_600_000, sideStones: 4_800_000, pattern: 500_000, milgrain: 300_000, accent: 400_000 } as const;
export type RingStyle = NonNullable<RingConfig['style']>;

/** Modelda yo'q bezaklar narxi. */
export const decorPrice = (model: RingModelOption, form: { pave: boolean; sideStones: boolean; pattern: Pattern | null; milgrain: boolean; accent?: string | null }) =>
  (form.pave && !model.pave ? DECOR_PRICES.pave : 0) +
  (form.sideStones && !model.sideStones ? DECOR_PRICES.sideStones : 0) +
  (form.pattern && form.pattern !== model.pattern ? DECOR_PRICES.pattern : 0) +
  (form.milgrain && !model.milgrain ? DECOR_PRICES.milgrain : 0) +
  (form.accent ? DECOR_PRICES.accent : 0);

/** Shakl uchun narx koeffitsiyentlari olinadigan eng mos model. */
export function modelForShape(models: RingModelOption[], shape: RingShape, milgrain = false): RingModelOption | null {
  const wanted: Record<RingShape, string[]> = {
    PLAIN: milgrain ? ['wedding', 'classic'] : ['classic', 'wedding'],
    SOLITAIRE: ['solitaire', 'vintage', 'minimal'],
    HALO: ['halo', 'luxury', 'solitaire'],
    BEZEL: ['minimal', 'solitaire'],
    ETERNITY: ['solitaire', 'minimal'],
  };
  const pool = models.filter((m) => takesStone(m) === (shape !== 'PLAIN'));
  return wanted[shape].map((slug) => pool.find((m) => m.slug === slug)).find(Boolean) ?? pool[0] ?? null;
}

/** Modelga mos bo'lmagan tanlovlarni eng yaqin ruxsat etilganiga almashtiradi. */
export function fitConfig(options: RingOptions, config: RingConfig): RingConfig {
  const model = options.models.find((m) => m.slug === config.model) ?? options.models[0]!;
  const width = Math.min(model.maxWidth, Math.max(model.minWidth, config.width));
  let { stone } = config;
  if (!takesStone(model)) stone = null;
  else if (stone || !allowsNoStone(model)) {
    const gem =
      options.gemstones.find((g) => g.code === stone?.code && model.gemstones.includes(g.code)) ??
      options.gemstones.find((g) => model.gemstones.includes(g.code))!;
    const shape = model.stoneShapes.includes(stone?.shape ?? '') ? stone!.shape : model.stoneShapes[0]!;
    const carats = allowedCarats(model, gem);
    const wanted = stone?.milliCt ?? 500;
    const milliCt = carats.reduce((best, c) => (Math.abs(c - wanted) < Math.abs(best - wanted) ? c : best), carats[0]!);
    stone = { code: gem.code, shape, milliCt } as RingConfig['stone'];
  }
  const base = config.base && options.bases.some((b) => b.slug === config.base && b.model === model.slug) ? config.base : null;
  // Erkin ko'rinish modelga mos bo'lishi shart: toshli shakl toshli modelda, halqa toshsiz modelda
  const style = !base && config.style && (config.style.shape !== 'PLAIN') === takesStone(model) ? config.style : null;
  const extras = (config.extras ?? []).filter((extra) => extraPrice(options, extra) !== null).slice(0, EXTRA_MAX);
  return { ...config, model: model.slug, base, style, width, stone, extras };
}

/** Qo'shimcha toshning narxi (o'rnatish bilan). Ro'yxatdan tashqari tanlov — null. */
export function extraPrice(options: RingOptions, { code, milliCt }: { code: string; milliCt: number }): number | null {
  const gem = options.gemstones.find((g) => g.code === code);
  if (!gem?.prices.length || !(EXTRA_CARATS as readonly number[]).includes(milliCt)) return null;
  const exact = gem.prices.find((p) => p.milliCt === milliCt);
  // Jadvaldagi eng kichik toshdan maydalari karatiga mutanosib baholanadi
  const smallest = gem.prices[0]!;
  const price = exact?.price ?? (milliCt < smallest.milliCt ? Math.round((smallest.price * milliCt) / smallest.milliCt / 1000) * 1000 : null);
  return price === null ? null : price + EXTRA_SETTING_PRICE;
}

/** Halqa shaklidagi modellarda tosh bo'lmaydi, toshli modellar esa toshsiz yasalmaydi. */
export const allowsNoStone = (model: RingModelOption) => !takesStone(model);

export function allowedCarats(model: RingModelOption, gem: RingOptions['gemstones'][number]): number[] {
  return gem.prices
    .map((p) => p.milliCt)
    .filter((c) => c >= model.minMilliCt && c <= model.maxMilliCt)
    .sort((a, b) => a - b);
}

/** Tanlov ruxsat etilgan bo'lsa narx tarkibi, aks holda null. */
export function quoteRing(options: RingOptions, config: RingConfig): RingQuote | null {
  const model = options.models.find((m) => m.slug === config.model);
  const ringBase = config.base ? options.bases.find((b) => b.slug === config.base) : null;
  if (config.base && (!ringBase || ringBase.model !== config.model)) return null;
  const styled = !ringBase && config.style ? config.style : null;
  const purity = options.purities.find((p) => p.value === config.purity);
  const metal = options.metals.find((m) => m.code === config.metal);
  if (!model || !purity || !metal || !options.sizes.includes(config.size)) return null;
  if (config.width < model.minWidth || config.width > model.maxWidth) return null;

  let stone = 0;
  if (config.stone) {
    const { code, shape, milliCt } = config.stone;
    const gem = options.gemstones.find((g) => g.code === code);
    if (!gem || !model.gemstones.includes(code) || !model.stoneShapes.includes(shape)) return null;
    if (!allowedCarats(model, gem).includes(milliCt)) return null;
    stone = gem.prices.find((p) => p.milliCt === milliCt)!.price;
  } else if (takesStone(model)) return null;
  let extras = 0;
  for (const extra of config.extras ?? []) {
    const price = extraPrice(options, extra);
    if (price === null) return null;
    extras += price;
  }

  // Vazn: asos 17-o'lcham, 2 mm en va 585 proba uchun; aylana o'lchamga mutanosib.
  const base = model.baseWeightMg + (model.widthStepMg * (config.width - 2000)) / 1000;
  const weightMg = Math.round((base * config.size * purity.densityMilli) / (170 * 1000));
  const round = (amount: number) => Math.round(amount / 1000) * 1000;
  const gold = round((weightMg * purity.pricePerGram) / 1000);
  const engraving = config.engraving ? options.engravingPrice : 0;
  const design = model.designPrice + (ringBase?.extra ?? 0) + (styled ? decorPrice(model, styled) : 0);
  const subtotal = gold + stone + extras + design + model.laborPrice + engraving;
  const discount = round((subtotal * options.discountPct) / 100);
  return {
    weightMg,
    metal: gold,
    stone: stone + extras,
    design,
    labor: model.laborPrice,
    engraving,
    discount,
    total: subtotal - discount,
  };
}

export function lookOf(model: RingModelOption, config: RingConfig, base?: RingBase | null): RingLook {
  const form = base ?? (config.style ? { ...config.style } : model);
  return {
    shape: form.shape,
    accent: 'accent' in form ? form.accent : null,
    size: config.size / 10,
    width: config.width / 1000,
    metal: config.metal,
    stone: config.stone && {
      type: config.stone.code,
      shape: config.stone.shape,
      carat: config.stone.milliCt / 1000,
    },
    pattern: form.pattern,
    milgrain: form.milgrain,
    pave: form.pave,
    sides: form.sideStones && config.stone ? 'DIAMOND' : null,
    engraving: config.engraving && { text: config.engraving.text, font: config.engraving.font },
    extras: (config.extras ?? []).map(({ code, milliCt, angle, offset }) => ({ type: code, carat: milliCt / 1000, angle, offset })),
  };
}

export const DEFAULT_CONFIG: RingConfig = {
  model: 'solitaire',
  base: null,
  style: null,
  metal: 'YELLOW',
  purity: 585,
  size: 170,
  width: 2000,
  stone: { code: 'DIAMOND', shape: 'ROUND', milliCt: 500 },
  engraving: null,
  extras: [],
};

/** Sozlamani havolaga joylash (base64url JSON) va qaytarib o'qish. */
export function encodeConfig(config: RingConfig): string {
  const bytes = new TextEncoder().encode(JSON.stringify(config));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
export function decodeConfig(value: string): unknown {
  try {
    const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))));
  } catch {
    return null;
  }
}
