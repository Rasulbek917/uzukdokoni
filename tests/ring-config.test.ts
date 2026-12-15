import { describe, expect, it } from 'vitest';
import { allowedCarats, DEFAULT_CONFIG, fitConfig, quoteRing, ringConfigSchema, type RingModelOption, type RingOptions } from '@/lib/ring-config';

const name = { uz: 'a', ru: 'a', en: 'a' };
const model = (patch: Partial<RingModelOption>): RingModelOption => ({
  slug: 'solitaire', name, description: null, image: null, glbUrl: null, shape: 'SOLITAIRE', pattern: null, milgrain: false, pave: false, sideStones: false,
  baseWeightMg: 2500, widthStepMg: 1000, minWidth: 2000, maxWidth: 4000, laborPrice: 1_000_000, designPrice: 200_000,
  stoneShapes: ['ROUND', 'OVAL'], gemstones: ['DIAMOND'], minMilliCt: 250, maxMilliCt: 1000, ...patch,
});
const options: RingOptions = {
  models: [model({}), model({ slug: 'plain', shape: 'PLAIN', stoneShapes: [], gemstones: [], maxWidth: 6000 })],
  metals: [{ code: 'YELLOW', name, hex: '#fff' }],
  purities: [{ value: 585, pricePerGram: 1_000_000, densityMilli: 1000 }, { value: 750, pricePerGram: 1_300_000, densityMilli: 1140 }],
  gemstones: [{ code: 'DIAMOND', name, hex: '#fff', prices: [{ milliCt: 100, price: 1 }, { milliCt: 500, price: 10_000_000 }, { milliCt: 2000, price: 90_000_000 }] }, { code: 'RUBY', name, hex: '#f00', prices: [{ milliCt: 500, price: 5 }] }],
  sizes: [160, 170, 180], engravingPrice: 250_000, discountPct: 0,
};
const base = DEFAULT_CONFIG;

describe('konstruktor narxi', () => {
  it('oltin, tosh, dizayn va ish haqidan yig‘iladi', () => {
    expect(quoteRing(options, base)).toMatchObject({ weightMg: 2500, metal: 2_500_000, stone: 10_000_000, design: 200_000, labor: 1_000_000, engraving: 0, total: 13_700_000 });
  });
  it('en, o‘lcham va proba vaznni oshiradi', () => {
    expect(quoteRing(options, { ...base, width: 3000 })!.weightMg).toBe(3500);
    expect(quoteRing(options, { ...base, size: 180 })!.weightMg).toBeGreaterThan(2500);
    expect(quoteRing(options, { ...base, purity: 750 })!.weightMg).toBe(2850);
  });
  it('gravyura va chegirmani hisoblaydi', () => {
    const engraving = { kind: 'NAME', text: 'Madina', font: 'SERIF' } as const;
    expect(quoteRing(options, { ...base, engraving })!.engraving).toBe(250_000);
    const quote = quoteRing({ ...options, discountPct: 10 }, base)!;
    expect(quote).toMatchObject({ discount: 1_370_000, total: 12_330_000 });
  });
  it('mos kelmaydigan tanlovga narx bermaydi', () => {
    expect(quoteRing(options, { ...base, width: 5000 })).toBeNull();
    expect(quoteRing(options, { ...base, size: 175 })).toBeNull();
    expect(quoteRing(options, { ...base, stone: null })).toBeNull();
    expect(quoteRing(options, { ...base, stone: { code: 'RUBY', shape: 'ROUND', milliCt: 500 } })).toBeNull();
    expect(quoteRing(options, { ...base, stone: { code: 'DIAMOND', shape: 'HEART', milliCt: 500 } })).toBeNull();
    expect(quoteRing(options, { ...base, stone: { code: 'DIAMOND', shape: 'ROUND', milliCt: 2000 } })).toBeNull();
    expect(quoteRing(options, { ...base, model: 'plain' })).toBeNull();
  });
  it('model almashganda tanlovni ruxsat etilganiga moslaydi', () => {
    expect(fitConfig(options, { ...base, model: 'plain' }).stone).toBeNull();
    const back = fitConfig(options, { ...base, model: 'solitaire', width: 6000, stone: null });
    expect(back).toMatchObject({ width: 4000, stone: { code: 'DIAMOND', shape: 'ROUND', milliCt: 500 } });
    expect(quoteRing(options, back)).not.toBeNull();
    expect(allowedCarats(options.models[0]!, options.gemstones[0]!)).toEqual([500]);
  });
  it('gravyura matnida faqat ruxsat etilgan belgilar', () => {
    const engrave = (text: string) => ringConfigSchema.safeParse({ ...base, engraving: { kind: 'TEXT', text, font: 'SERIF' } }).success;
    expect(engrave('Мадина ♥ 12.06.2027')).toBe(true);
    expect(engrave('<script>')).toBe(false);
    expect(engrave('a'.repeat(25))).toBe(false);
  });
});
