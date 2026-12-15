import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductEditor } from '@/components/admin/product-editor';
import type { ProductInput } from '@/lib/admin-product';
import { pick, type Localized } from '@/lib/locale';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';

export const metadata: Metadata = { title: 'Mahsulot' };
const empty = () => ({ uz: '', ru: '', en: '' });
const texts = (value: unknown) => ({ ...empty(), ...(value as Localized | null) });

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  await staffPage('ADMIN');
  const { id } = await params;
  const order = { sortOrder: 'asc' } as const;
  const [product, metals, purities, sizes, gemstones, collections, categories] = await Promise.all([
    id === 'new' ? null : db.product.findUnique({
      where: { id },
      include: { categories: true, images: { orderBy: order }, videos: { orderBy: order }, frames: { orderBy: { position: 'asc' } }, models: { where: { active: true }, take: 1 }, variants: { include: { inventory: true, size: true, metal: true, purity: true } } },
    }),
    db.metal.findMany({ orderBy: order }), db.goldPurity.findMany({ orderBy: { value: 'asc' } }), db.ringSize.findMany({ orderBy: { value: 'asc' } }), db.gemstone.findMany({ orderBy: order }), db.collection.findMany({ orderBy: order }), db.category.findMany({ orderBy: order }),
  ]);
  if (id !== 'new' && !product) notFound();
  const initial: ProductInput = product
    ? {
        slug: product.slug, sku: product.sku, name: texts(product.name), description: texts(product.description), care: texts(product.care), status: product.status, gender: product.gender,
        collectionId: product.collectionId, gemstoneId: product.gemstoneId, stoneShape: product.stoneShape, stoneMilliCt: product.stoneMilliCt, bandWidthUm: product.bandWidthUm,
        isNew: product.isNew, isBestseller: product.isBestseller, isFeatured: product.isFeatured, seoTitle: texts(product.seoTitle), seoDescription: texts(product.seoDescription),
        categoryIds: product.categories.map((c) => c.categoryId), images: product.images.map(({ url, metalId }) => ({ url, metalId })), videos: product.videos.map(({ url, poster }) => ({ url, poster })),
        frames: product.frames.map((f) => f.url), glbUrl: product.models[0]?.url ?? null,
        variants: product.variants
          .sort((a, b) => a.metal.sortOrder - b.metal.sortOrder || a.purity.value - b.purity.value || (a.size?.value ?? 0) - (b.size?.value ?? 0))
          .map((v) => ({ id: v.id, sku: v.sku, metalId: v.metalId, purityId: v.purityId, sizeId: v.sizeId, weightMg: v.weightMg, price: Number(v.price), oldPrice: v.oldPrice === null ? null : Number(v.oldPrice), active: v.active, quantity: v.inventory?.quantity ?? 0, quantityWas: v.inventory?.quantity ?? 0, lowStock: v.inventory?.lowStock ?? 2 })),
      }
    : {
        slug: '', sku: '', name: empty(), description: empty(), care: empty(), status: 'DRAFT', gender: 'WOMEN', collectionId: null, gemstoneId: null, stoneShape: null, stoneMilliCt: null, bandWidthUm: null,
        isNew: true, isBestseller: false, isFeatured: false, seoTitle: empty(), seoDescription: empty(), categoryIds: [], variants: [], images: [], videos: [], frames: [], glbUrl: null,
      };
  return (
    <ProductEditor
      key={product?.updatedAt.toISOString() ?? 'new'} id={product?.id ?? null} initial={initial}
      lists={{
        metals: metals.map((m) => ({ id: m.id, code: m.code, name: pick(m.name, 'uz'), hex: m.hex, accent: m.hexAccent })), purities: purities.map((p) => ({ id: p.id, value: p.value })), sizes: sizes.map((s) => ({ id: s.id, value: s.value })),
        gemstones: gemstones.map((g) => ({ id: g.id, name: pick(g.name, 'uz') })), collections: collections.map((c) => ({ id: c.id, name: c.name })), categories: categories.map((c) => ({ id: c.id, name: pick(c.name, 'uz'), child: Boolean(c.parentId) })),
      }}
    />
  );
}
