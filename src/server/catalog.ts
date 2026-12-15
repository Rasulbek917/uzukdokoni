import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { Prisma } from '@/generated/prisma/client';
import { PAGE_SIZE, type CatalogFilter } from '@/lib/catalog';
import { pick, type Locale } from '@/lib/locale';
import { JEWEL_CATEGORIES, kindOf, MAX_RING_SIZE, RINGS, type ProductKind } from '@/lib/product-kind';
import { normalizeText } from '@/lib/search-text';
import type { ProductCard, ProductDetail } from '@/lib/types';
import { db } from './db';

const activeVariant = { active: true, metal: { active: true }, purity: { active: true } } satisfies Prisma.ProductVariantWhereInput;

const cardSelect = {
  id: true, slug: true, sku: true, name: true, gender: true, minPrice: true, minOldPrice: true, discountPct: true,
  isNew: true, isBestseller: true, inStock: true,
  images: { orderBy: { sortOrder: 'asc' }, select: { url: true, metalId: true } },
  variants: {
    where: activeVariant,
    distinct: ['metalId', 'purityId'],
    orderBy: [{ price: 'asc' }, { weightMg: 'asc' }],
    select: {
      weightMg: true,
      purity: { select: { value: true } },
      metal: { select: { id: true, code: true, name: true, hex: true, hexAccent: true, sortOrder: true } },
    },
  },
  _count: { select: { frames: true, models: { where: { active: true } } } },
} satisfies Prisma.ProductSelect;
type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

function toCard(row: CardRow, locale: string): ProductCard {
  const order = new Map(row.images.map((image, index) => [image.metalId, index] as const).reverse());
  const metals = [...new Map(row.variants.map((v) => [v.metal.id, v.metal])).values()]
    .sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99))
    .map((metal) => {
      const own = row.images.filter((image) => image.metalId === metal.id);
      const images = own.length ? own : row.images;
      return {
        code: metal.code, name: pick(metal.name, locale), hex: metal.hex, hexAccent: metal.hexAccent,
        image: images[0]?.url ?? null, imageAlt: images[1]?.url ?? null,
      };
    });
  return {
    id: row.id, slug: row.slug, sku: row.sku, name: pick(row.name, locale),
    price: Number(row.minPrice), oldPrice: row.minOldPrice === null ? null : Number(row.minOldPrice), discountPct: row.discountPct,
    image: metals[0]?.image ?? row.images[0]?.url ?? null, imageAlt: metals[0]?.imageAlt ?? row.images[1]?.url ?? null,
    metals, purities: [...new Set(row.variants.map((v) => v.purity.value))].sort(),
    weight: (row.variants[0]?.weightMg ?? 0) / 1000,
    isNew: row.isNew, isBestseller: row.isBestseller, inStock: row.inStock,
    has360: row._count.frames > 0 || row._count.models > 0, isSet: row.gender === 'COUPLE',
  };
}

const ORDER: Record<CatalogFilter['sort'], Prisma.ProductOrderByWithRelationInput[]> = {
  popular: [{ popularity: 'desc' }],
  priceAsc: [{ minPrice: 'asc' }],
  priceDesc: [{ minPrice: 'desc' }],
  newest: [{ publishedAt: 'desc' }],
  discount: [{ discountPct: 'desc' }, { popularity: 'desc' }],
};

const jewel = { categories: { some: { category: { slug: { in: JEWEL_CATEGORIES } } } } } satisfies Prisma.ProductWhereInput;
export const ringsOnly: Prisma.ProductWhereInput = { NOT: jewel };
/** Bir turdagi buyumlar: uzukka uzuk, bilaguzukka bilaguzuk taklif qilinadi. */
export const sameKind = (kind: ProductKind): Prisma.ProductWhereInput =>
  kind === 'ring' ? ringsOnly : { categories: { some: { category: { slug: JEWEL_CATEGORIES[kind === 'bracelet' ? 0 : 1]! } } } };

export function catalogWhere(filter: CatalogFilter): Prisma.ProductWhereInput {
  const and: Prisma.ProductWhereInput[] = [{ status: 'ACTIVE' }];
  for (const word of normalizeText(filter.q).split(' ').filter(Boolean)) and.push({ searchText: { contains: word } });
  if (filter.category.length)
    and.push({
      OR: [
        { categories: { some: { category: { active: true, OR: [{ slug: { in: filter.category } }, { parent: { slug: { in: filter.category } } }] } } } },
        ...(filter.category.includes(RINGS) ? [ringsOnly] : []),
      ],
    });
  if (filter.collection.length) and.push({ collection: { slug: { in: filter.collection } } });
  if (filter.stone.length)
    and.push({
      OR: [
        { gemstone: { code: { in: filter.stone } } },
        ...(filter.stone.includes('NONE') ? [{ gemstoneId: null }] : []),
      ],
    });
  if (filter.gender.length)
    and.push({
      gender: { in: ['UNISEX', 'COUPLE', ...(filter.gender.includes('women') ? (['WOMEN'] as const) : []), ...(filter.gender.includes('men') ? (['MEN'] as const) : [])] },
    });
  if (filter.sale) and.push({ discountPct: { gt: 0 } });
  if (filter.isNew) and.push({ isNew: true });
  if (filter.bestseller) and.push({ isBestseller: true });

  // Bitta variant hamma shartga birdan mos kelishi kerak (masalan, 750 proba VA 17-o'lcham VA mavjud).
  const variant: Prisma.ProductVariantWhereInput[] = [activeVariant];
  if (filter.metal.length)
    variant.push({
      OR: [
        { metal: { code: { in: filter.metal } } },
        ...(filter.metal.includes('TWO_TONE') ? [{ metal: { hexAccent: { not: null } } }] : []),
      ],
    });
  if (filter.purity.length) variant.push({ purity: { value: { in: filter.purity } } });
  if (filter.size.length) {
    // 17 — uzukda diametr, bilaguzukda uzunlik: o'lcham filtri faqat uzuklarga tegishli
    and.push(ringsOnly);
    variant.push({ size: { value: { in: filter.size } } });
  }
  if (filter.priceMin !== null) variant.push({ price: { gte: Math.round(filter.priceMin) } });
  if (filter.priceMax !== null) variant.push({ price: { lte: Math.round(filter.priceMax) } });
  if (filter.weightMin !== null) variant.push({ weightMg: { gte: Math.round(filter.weightMin * 1000) } });
  if (filter.weightMax !== null) variant.push({ weightMg: { lte: Math.round(filter.weightMax * 1000) } });
  if (filter.stock) variant.push({ inventory: { quantity: { gt: 0 } } });
  and.push({ variants: { some: { AND: variant } } });
  return { AND: and };
}

export async function getCatalog(filter: CatalogFilter, locale: string) {
  const where = catalogWhere(filter);
  const [total, rows] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where, select: cardSelect, orderBy: [...ORDER[filter.sort], { id: 'asc' }],
      skip: (filter.page - 1) * PAGE_SIZE, take: PAGE_SIZE,
    }),
  ]);
  return { total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), products: rows.map((row) => toCard(row, locale)) };
}

export async function getCards(locale: string, where: Prisma.ProductWhereInput, sort: CatalogFilter['sort'] = 'popular', take = 8) {
  const rows = await db.product.findMany({
    where: { AND: [{ status: 'ACTIVE', variants: { some: activeVariant } }, where] },
    select: cardSelect, orderBy: [...ORDER[sort], { id: 'asc' }], take,
  });
  return rows.map((row) => toCard(row, locale));
}

export async function getCardsByIds(ids: string[], locale: string) {
  const cards = new Map((await getCards(locale, { id: { in: ids } }, 'popular', 60)).map((card) => [card.id, card]));
  return ids.flatMap((id) => cards.get(id) ?? []);
}

/** Ko'rilgan uzuklarning to'plami va toshiga yaqin takliflar; yetmasa, tanlangan modellar bilan to'ldiriladi. */
export async function getRecommended(seen: string[], locale: string, take = 8) {
  const viewed = seen.length
    ? await db.product.findMany({ where: { id: { in: seen } }, select: { collectionId: true, gemstoneId: true } })
    : [];
  const ids = (key: 'collectionId' | 'gemstoneId') => [...new Set(viewed.flatMap((p) => p[key] ?? []))];
  const close = viewed.length
    ? await getCards(
        locale,
        { id: { notIn: seen }, OR: [{ collectionId: { in: ids('collectionId') } }, { gemstoneId: { in: ids('gemstoneId') } }] },
        'popular', take,
      )
    : [];
  if (close.length >= take) return close;
  const rest = await getCards(
    locale, { id: { notIn: [...seen, ...close.map((p) => p.id)] }, isFeatured: true }, 'popular', take - close.length,
  );
  return [...close, ...rest];
}

export async function getProduct(slug: string, locale: string): Promise<ProductDetail | null> {
  const row = await db.product.findFirst({
    where: { slug, status: 'ACTIVE' },
    include: {
      images: { orderBy: { sortOrder: 'asc' }, include: { metal: { select: { code: true } } } },
      videos: { orderBy: { sortOrder: 'asc' } },
      frames: { orderBy: { position: 'asc' } },
      models: { where: { active: true }, orderBy: { createdAt: 'desc' }, take: 1 },
      gemstone: true,
      collection: true,
      categories: { include: { category: true }, where: { category: { active: true } }, orderBy: { category: { sortOrder: 'asc' } } },
      reviews: { where: { status: 'APPROVED' }, orderBy: { createdAt: 'desc' }, take: 20, include: { user: { select: { name: true } } } },
      variants: {
        where: activeVariant, orderBy: [{ price: 'asc' }, { size: { value: 'asc' } }],
        include: { metal: true, purity: true, size: true, inventory: true },
      },
    },
  });
  if (!row || !row.variants.length) return null;
  const name = pick(row.name, locale);
  const card = toCard(
    { ...row, variants: row.variants, _count: { frames: row.frames.length, models: row.models.length } } as unknown as CardRow, locale,
  );
  const category = row.categories[0]?.category;
  return {
    ...card, kind: kindOf(row.categories.map((c) => c.category.slug)), description: pick(row.description, locale), care: pick(row.care, locale), gender: row.gender,
    stone: row.gemstone && {
      code: row.gemstone.code, name: pick(row.gemstone.name, locale), hex: row.gemstone.hex, shape: row.stoneShape, milliCt: row.stoneMilliCt,
    },
    bandWidth: row.bandWidthUm === null ? null : row.bandWidthUm / 1000,
    collection: row.collection?.active ? { slug: row.collection.slug, name: row.collection.name } : null,
    category: category ? { slug: category.slug, name: pick(category.name, locale) } : null,
    variants: row.variants.map((v) => ({
      id: v.id, sku: v.sku, metal: v.metal.code, purity: v.purity.value, size: v.size?.value ?? null, weight: v.weightMg / 1000,
      price: Number(v.price), oldPrice: v.oldPrice === null ? null : Number(v.oldPrice), stock: v.inventory?.quantity ?? 0,
    })),
    images: row.images.map((image) => ({ url: image.url, alt: pick(image.alt, locale) || name, metal: image.metal?.code ?? null })),
    videos: row.videos.map((v) => ({ url: v.url, poster: v.poster })),
    frames: row.frames.map((f) => f.url), model: row.models[0]?.url ?? null,
    rating: row.ratingCount ? row.ratingSum / row.ratingCount : 0, reviewCount: row.ratingCount,
    reviews: row.reviews.map((r) => ({ id: r.id, author: r.user.name || '—', rating: r.rating, text: r.text, date: r.createdAt.toISOString() })),
    seoTitle: pick(row.seoTitle, locale) || name,
    seoDescription: pick(row.seoDescription, locale) || pick(row.description, locale),
  };
}

export async function getFacets(locale: string) {
  const t = await getTranslations({ locale: locale as Locale, namespace: 'catalog' });
  const order = { sortOrder: 'asc' } as const;
  const [categories, collections, sizes, purities, gemstones, range, weight] = await Promise.all([
    db.category.findMany({ where: { active: true, href: null }, orderBy: order }),
    db.collection.findMany({ where: { active: true }, orderBy: order }),
    db.ringSize.findMany({ where: { active: true, value: { lte: MAX_RING_SIZE }, variants: { some: { product: { status: 'ACTIVE', ...ringsOnly } } } }, orderBy: { value: 'asc' } }),
    db.goldPurity.findMany({ where: { active: true }, orderBy: { value: 'asc' } }),
    db.gemstone.findMany({ where: { active: true }, orderBy: order }),
    db.product.aggregate({ where: { status: 'ACTIVE' }, _min: { minPrice: true }, _max: { minPrice: true } }),
    db.productVariant.aggregate({ where: { active: true, product: { status: 'ACTIVE' } }, _min: { weightMg: true }, _max: { weightMg: true } }),
  ]);
  return {
    categories: [
      { value: RINGS, label: t('rings'), description: t('ringsLead'), parentId: null },
      ...categories.map((c) => ({ value: c.slug, label: pick(c.name, locale), description: pick(c.description, locale), parentId: c.parentId })),
    ],
    collections: collections.map((c) => ({ value: c.slug, label: c.name, description: pick(c.description, locale) })),
    sizes: sizes.map((s) => s.value),
    purities: purities.map((p) => p.value),
    stones: gemstones.map((g) => ({ value: g.code, label: pick(g.name, locale), hex: g.hex })),
    price: [Number(range._min.minPrice ?? 0), Number(range._max.minPrice ?? 0)] as const,
    weight: [(weight._min.weightMg ?? 0) / 1000, (weight._max.weightMg ?? 0) / 1000] as const,
  };
}
export type Facets = Awaited<ReturnType<typeof getFacets>>;

/** Variantlar yoki zaxira o'zgarganda kartochka va filtrlardagi umumiy qiymatlarni yangilaydi. */
export async function refreshProduct(productId: string, client: Prisma.TransactionClient | typeof db = db) {
  const variants = await client.productVariant.findMany({
    where: { productId, active: true }, include: { inventory: true }, orderBy: { price: 'asc' },
  });
  const cheapest = variants[0];
  const pct = variants.map((v) => (v.oldPrice && v.oldPrice > v.price ? Math.round(Number(((v.oldPrice - v.price) * 1000n) / v.oldPrice) / 10) : 0));
  await client.product.update({
    where: { id: productId },
    data: {
      minPrice: cheapest?.price ?? 0, minOldPrice: cheapest?.oldPrice ?? null, discountPct: Math.max(0, ...pct),
      inStock: variants.some((v) => (v.inventory?.quantity ?? 0) > 0),
    },
  });
}
