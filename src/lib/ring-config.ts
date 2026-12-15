import { z } from 'zod';
import type { Localized } from './locale';
import { ENGRAVING_FONTS, GEM_CODES, METAL_CODES, STONE_SHAPES, type Pattern, type RingLook, type RingShape } from './ring-look';

/*
 * Konstruktorning yagona manbasi: mijozdagi jonli narx ham, serverdagi yakuniy narx ham shu
 * funksiyalar bilan hisoblanadi. Server bazadagi koeffitsiyentlarni qayta o'qiydi.
 */

export const ENGRAVING_MAX = 24;
export const CARATS = [100, 250, 500, 1000, 1500, 2000] as const;

export const ringConfigSchema = z.strictObject({
  model: z.string().min(1).max(40),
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

export interface RingOptions {
  models: RingModelOption[];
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
  return { ...config, model: model.slug, width, stone };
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

  // Vazn: asos 17-o'lcham, 2 mm en va 585 proba uchun; aylana o'lchamga mutanosib.
  const base = model.baseWeightMg + (model.widthStepMg * (config.width - 2000)) / 1000;
  const weightMg = Math.round((base * config.size * purity.densityMilli) / (170 * 1000));
  const round = (amount: number) => Math.round(amount / 1000) * 1000;
  const gold = round((weightMg * purity.pricePerGram) / 1000);
  const engraving = config.engraving ? options.engravingPrice : 0;
  const subtotal = gold + stone + model.designPrice + model.laborPrice + engraving;
  const discount = round((subtotal * options.discountPct) / 100);
  return {
    weightMg,
    metal: gold,
    stone,
    design: model.designPrice,
    labor: model.laborPrice,
    engraving,
    discount,
    total: subtotal - discount,
  };
}

export function lookOf(model: RingModelOption, config: RingConfig): RingLook {
  return {
    shape: model.shape,
    size: config.size / 10,
    width: config.width / 1000,
    metal: config.metal,
    stone: config.stone && {
      type: config.stone.code,
      shape: config.stone.shape,
      carat: config.stone.milliCt / 1000,
    },
    pattern: model.pattern,
    milgrain: model.milgrain,
    pave: model.pave,
    sides: model.sideStones ? 'DIAMOND' : null,
    engraving: config.engraving && { text: config.engraving.text, font: config.engraving.font },
  };
}

export const DEFAULT_CONFIG: RingConfig = {
  model: 'solitaire',
  metal: 'YELLOW',
  purity: 585,
  size: 170,
  width: 2000,
  stone: { code: 'DIAMOND', shape: 'ROUND', milliCt: 500 },
  engraving: null,
};
