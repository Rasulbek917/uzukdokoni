import 'server-only';
import { cache } from 'react';
import type { Localized } from '@/lib/locale';
import { JEWEL_CATEGORIES, MAX_RING_SIZE } from '@/lib/product-kind';
import { decorPrice, modelForShape, type RingBase, type RingConfig, type RingModelOption, type RingOptions } from '@/lib/ring-config';
import { GEM_CODES, METAL_CODES, STONE_SHAPES, type Pattern, type RingShape } from '@/lib/ring-look';
import { products as seedProducts } from '../../prisma/data/products';
import { db } from './db';
import { getSettings } from './settings';

/** Katalog uzuklarining 3D shakli boshlang'ich ma'lumotda yozilgan; admin qo'shgan uzuk toshiga qarab taxmin qilinadi. */
const SEED_LOOKS = new Map(seedProducts.flatMap((p) => (p.look ? [[p.slug, p.look] as const] : [])));
async function loadBases(models: RingModelOption[]): Promise<RingBase[]> {
  const rows = await db.product.findMany({
    where: { status: 'ACTIVE', categories: { none: { category: { slug: { in: JEWEL_CATEGORIES } } } } },
    orderBy: [{ popularity: 'desc' }],
    select: {
      slug: true, name: true, minPrice: true, stoneShape: true, stoneMilliCt: true, bandWidthUm: true,
      gemstone: { select: { code: true } },
      categories: { select: { category: { select: { slug: true } } } },
      images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } },
      variants: { where: { active: true }, take: 1, select: { metal: { select: { code: true } } } },
    },
  });
  return rows.flatMap((row): RingBase[] => {
    const seed = SEED_LOOKS.get(row.slug);
    const code = GEM_CODES.find((c) => c === row.gemstone?.code);
    const cut = STONE_SHAPES.find((c) => c === row.stoneShape) ?? 'ROUND';
    const shape: RingShape = seed?.shape ?? (code ? 'SOLITAIRE' : 'PLAIN');
    const milgrain = seed?.milgrain ?? false;
    const model = modelForShape(models, shape, milgrain);
    if (!model) return [];
    const pattern = seed?.pattern ?? null;
    const pave = seed?.pave ?? false;
    const sideStones = Boolean(seed?.sides);
    const stoneLook = seed?.stone ?? (code ? { type: code, shape: cut, carat: (row.stoneMilliCt ?? 500) / 1000 } : null);
    const width = Math.round(((seed?.width ?? (row.bandWidthUm ?? 2000) / 1000) * 1000) / 500) * 500;
    const metal = METAL_CODES.find((m) => m === row.variants[0]?.metal.code) ?? 'YELLOW';
    const stone: RingConfig['stone'] = stoneLook && model.gemstones.length ? { code: stoneLook.type, shape: stoneLook.shape, milliCt: Math.round(stoneLook.carat * 1000) } : null;
    return [{
      slug: row.slug, name: row.name as unknown as Localized, image: row.images[0]?.url ?? null,
      categories: row.categories.map((c) => c.category.slug), price: Number(row.minPrice),
      model: model.slug, shape, pattern, milgrain, pave, sideStones,
      extra: decorPrice(model, { pave, sideStones, pattern, milgrain }),
      start: { metal, width: Math.min(6000, Math.max(2000, width)), stone },
    }];
  });
}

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
  const modelOptions: RingModelOption[] = models.map((m) => ({
      slug: m.slug, name: m.name as unknown as Localized, description: m.description as unknown as Localized | null,
      image: m.image, glbUrl: m.glbUrl, shape: m.shape as RingShape, pattern: m.pattern as Pattern | null,
      milgrain: m.milgrain, pave: m.pave, sideStones: m.sideStones, baseWeightMg: m.baseWeightMg, widthStepMg: m.widthStepMg,
      minWidth: m.minWidthUm, maxWidth: m.maxWidthUm, laborPrice: Number(m.laborPrice), designPrice: Number(m.designPrice),
      stoneShapes: m.stoneShapes,
      gemstones: m.gemstones.filter((code) => gemstones.some((g) => g.code === code && g.prices.length)),
      minMilliCt: m.minMilliCt, maxMilliCt: m.maxMilliCt,
  }));
  return {
    models: modelOptions,
    bases: await loadBases(modelOptions),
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
