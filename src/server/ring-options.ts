import 'server-only';
import { cache } from 'react';
import type { Localized } from '@/lib/locale';
import { MAX_RING_SIZE } from '@/lib/product-kind';
import type { RingOptions } from '@/lib/ring-config';
import { METAL_CODES, type Pattern, type RingShape } from '@/lib/ring-look';
import { db } from './db';
import { getSettings } from './settings';

/** Konstruktor koeffitsiyentlari: hammasi admin panelda o'zgaradi. */
export const getRingOptions = cache(async (): Promise<RingOptions> => {
  const order = { sortOrder: 'asc' } as const;
  const [models, metals, purities, gemstones, sizes, settings] = await Promise.all([
    db.ringModel.findMany({ where: { active: true }, orderBy: order }),
    db.metal.findMany({ where: { active: true, configurable: true }, orderBy: order }),
    db.goldPurity.findMany({ where: { active: true }, orderBy: { value: 'asc' } }),
    db.gemstone.findMany({ where: { active: true }, orderBy: order, include: { prices: { orderBy: { milliCt: 'asc' } } } }),
    db.ringSize.findMany({ where: { active: true, value: { lte: MAX_RING_SIZE } }, orderBy: { value: 'asc' } }),
    getSettings(),
  ]);
  return {
    models: models.map((m) => ({
      slug: m.slug, name: m.name as unknown as Localized, description: m.description as unknown as Localized | null,
      image: m.image, glbUrl: m.glbUrl, shape: m.shape as RingShape, pattern: m.pattern as Pattern | null,
      milgrain: m.milgrain, pave: m.pave, sideStones: m.sideStones, baseWeightMg: m.baseWeightMg, widthStepMg: m.widthStepMg,
      minWidth: m.minWidthUm, maxWidth: m.maxWidthUm, laborPrice: Number(m.laborPrice), designPrice: Number(m.designPrice),
      stoneShapes: m.stoneShapes,
      gemstones: m.gemstones.filter((code) => gemstones.some((g) => g.code === code && g.prices.length)),
      minMilliCt: m.minMilliCt, maxMilliCt: m.maxMilliCt,
    })),
    metals: metals.filter((m) => METAL_CODES.some((code) => code === m.code)).map((m) => ({ code: m.code, name: m.name as unknown as Localized, hex: m.hex })),
    purities: purities.map((p) => ({ value: p.value, pricePerGram: Number(p.pricePerGram), densityMilli: p.densityMilli })),
    gemstones: gemstones.map((g) => ({
      code: g.code, name: g.name as unknown as Localized, hex: g.hex,
      prices: g.prices.map((p) => ({ milliCt: p.milliCt, price: Number(p.price) })),
    })),
    sizes: sizes.map((s) => s.value),
    engravingPrice: settings.configurator.engravingPrice,
    discountPct: settings.configurator.discountPct,
  };
});
