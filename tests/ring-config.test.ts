import { describe, expect, it } from 'vitest';
import { draftJsonSchema, draftToConfig, ringAiBrief } from '@/lib/ring-ai';
import { allowedCarats, DEFAULT_CONFIG, fitConfig, quoteRing, ringConfigSchema, type RingModelOption, type RingOptions } from '@/lib/ring-config';

const name = { uz: 'a', ru: 'a', en: 'a' };
const model = (patch: Partial<RingModelOption>): RingModelOption => ({
  slug: 'solitaire', name, description: null, image: null, glbUrl: null, shape: 'SOLITAIRE', pattern: null, milgrain: false, pave: false, sideStones: false,
  baseWeightMg: 2500, widthStepMg: 1000, minWidth: 2000, maxWidth: 4000, laborPrice: 1_000_000, designPrice: 200_000,
  stoneShapes: ['ROUND', 'OVAL'], gemstones: ['DIAMOND'], minMilliCt: 250, maxMilliCt: 1000, ...patch,
});
const options: RingOptions = {
  models: [model({}), model({ slug: 'plain', shape: 'PLAIN', stoneShapes: [], gemstones: [], maxWidth: 6000 })],
  bases: [{
    slug: 'aurelia', name, image: null, categories: ['ayollar'], price: 1, model: 'solitaire', shape: 'HALO', pattern: null, milgrain: false, pave: true, sideStones: false,
    extra: 1_600_000, start: { metal: 'YELLOW', width: 2000, stone: { code: 'DIAMOND', shape: 'ROUND', milliCt: 500 } },
  }],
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

describe('katalog uzugi va qo‘shimcha toshlar', () => {
  it('katalog uzugining bezak ishi dizayn narxiga qo‘shiladi', () => {
    expect(quoteRing(options, { ...base, base: 'aurelia' })!.design).toBe(1_800_000);
  });
  it('boshqa modelga o‘tilsa katalog uzugi tushib qoladi', () => {
    expect(fitConfig(options, { ...base, model: 'plain', base: 'aurelia' }).base).toBeNull();
    expect(quoteRing(options, { ...base, model: 'plain', stone: null, base: 'aurelia' })).toBeNull();
  });
  it('qo‘shimcha tosh narxi va o‘rnatish ishi tosh qatoriga qo‘shiladi', () => {
    const one = { code: 'DIAMOND', milliCt: 100, angle: 1, offset: 0 } as const;
    const tiny = { code: 'DIAMOND', milliCt: 50, angle: -1, offset: 0.5 } as const;
    const plainQuote = quoteRing(options, base)!;
    const withStones = quoteRing(options, { ...base, extras: [one, tiny] })!;
    // 0,1 ct jadvalda 1 so'm, 0,05 ct undan mutanosib (1000 ga yaxlitlanadi), har biriga 150 000 ish
    expect(withStones.stone - plainQuote.stone).toBe(1 + 150_000 + 0 + 150_000);
    expect(withStones.total - plainQuote.total).toBe(300_001);
  });
  it('ruxsat etilmagan o‘lchamdagi tosh rad etiladi', () => {
    expect(quoteRing(options, { ...base, extras: [{ code: 'DIAMOND', milliCt: 333, angle: 0, offset: 0 }] })).toBeNull();
    expect(fitConfig(options, { ...base, extras: [{ code: 'DIAMOND', milliCt: 333, angle: 0, offset: 0 }] }).extras).toEqual([]);
  });
});

describe('matndan uzuk (AI qoralamasi)', () => {
  const draft = {
    title: 'Madina', shape: 'SOLITAIRE' as const, pattern: 'islimi' as const, milgrain: false, pave: false, sideStones: false, accentMetal: 'WHITE' as const,
    metal: 'YELLOW', purity: 700, sizeMm: 17.3, widthMm: 2.4,
    stone: { code: 'DIAMOND', shape: 'OVAL' as const, carat: 0.6 },
    extras: [{ code: 'DIAMOND', carat: 0.04, angleDeg: 10, across: 2 }, { code: 'RUBY', carat: 0.3, angleDeg: 270, across: 0 }],
    engraving: { kind: 'NAME' as const, text: 'Madina' }, note: 'ok',
  };
  it('qiymatlarni eng yaqin ruxsat etilgan tanlovga keltiradi va narxlanadigan sozlama qaytaradi', () => {
    const config = draftToConfig(options, draft);
    expect(config).toMatchObject({ model: 'solitaire', purity: 750, size: 170, width: 2500, stone: { code: 'DIAMOND', shape: 'OVAL', milliCt: 500 }, engraving: { text: 'Madina' } });
    expect(config.style).toEqual({ shape: 'SOLITAIRE', pattern: 'islimi', milgrain: false, pave: false, sideStones: false, accent: 'WHITE' });
    // Naqsh (500 000) va ikki rangli oltin (400 000) dizayn narxiga qo'shiladi
    expect(quoteRing(options, config)!.design).toBe(200_000 + 500_000 + 400_000);
  });
  it('toshsiz shaklda markaziy tosh bo‘lmaydi va toshsiz model tanlanadi', () => {
    const config = draftToConfig(options, { ...draft, shape: 'PLAIN', stone: null, extras: [] });
    expect(config).toMatchObject({ model: 'plain', stone: null, style: { shape: 'PLAIN' } });
    expect(quoteRing(options, config)).not.toBeNull();
  });
  it('markaziy tosh ustiga tushgan va burchak va o‘lchami noto‘g‘ri toshlarni tuzatadi', () => {
    const [first, ...rest] = draftToConfig(options, draft).extras!;
    expect(first!.angle).toBeCloseTo(0.45);
    expect(first!.offset).toBe(0.85);
    expect(first!.milliCt).toBe(50);
    // 270° → −90° (chap tomon), 0,3 ct → eng yaqin narxlanadigan 0,25 ct
    expect(rest).toEqual([{ code: 'RUBY', milliCt: 250, angle: -Math.PI / 2, offset: 0 }]);
  });
  it('ko‘rsatma va JSON sxema do‘kon tanlovlaridan yasaladi', () => {
    expect(ringAiBrief(options, 'uz')).toContain('SOLITAIRE');
    expect(JSON.stringify(draftJsonSchema(options))).toContain('"DIAMOND"');
    expect(draftJsonSchema(options)).not.toHaveProperty('$schema');
  });
});
