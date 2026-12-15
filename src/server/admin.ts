import 'server-only';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { Prisma } from '@/generated/prisma/client';
import { ApiError } from '@/lib/api-error';
import type { ProductInput } from '@/lib/admin-product';
import { resourceOf, type FieldDef, type ResourceKey, type Values } from '@/lib/admin-resources';
import { buildSearchText } from '@/lib/search-text';
import { audit } from './audit';
import { refreshProduct } from './catalog';
import { db, type Tx } from './db';
import { currentUser, hasRole, type StaffRole } from './session';

/** Admin sahifalari uchun tekshiruv: har bir sahifa o'zi chaqiradi, faqat layout'ga ishonilmaydi. */
export async function staffPage(minimum: StaffRole = 'MANAGER') {
  const user = await currentUser();
  if (!user || user.role === 'CUSTOMER') redirect('/login?next=/admin');
  if (!hasRole(user.role, minimum)) redirect('/admin/orders');
  return user;
}

/** Admin yozuvidan keyin saytning keshlangan sahifalari yangilanadi. */
export const refreshSite = () => revalidatePath('/', 'layout');

interface Delegate {
  findMany: (args?: object) => Promise<Values[]>;
  findUnique: (args: object) => Promise<Values | null>;
  create: (args: object) => Promise<{ id: string }>;
  update: (args: object) => Promise<{ id: string }>;
  delete: (args: object) => Promise<unknown>;
  aggregate: (args: object) => Promise<{ _max: { sortOrder: number | null } }>;
}
const delegate = (key: ResourceKey, client: Tx | typeof db = db) => client[resourceOf(key).model] as unknown as Delegate;

const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value, (_, v: unknown) => (typeof v === 'bigint' ? Number(v) : v))) as T;

export async function listResource(key: ResourceKey): Promise<(Values & { id: string })[]> {
  const { sortable, orderBy } = resourceOf(key);
  const rows = await delegate(key).findMany({
    orderBy: sortable ? { sortOrder: 'asc' } : orderBy,
    ...(key === 'gemstones' && { include: { prices: { orderBy: { milliCt: 'asc' } } } }),
  });
  return plain(rows) as (Values & { id: string })[];
}

const toDb = (fields: FieldDef[], values: Values) =>
  Object.fromEntries(
    fields.filter((f) => f.type !== 'prices').map((f) => [f.name, f.type === 'localized' && values[f.name] === null ? Prisma.DbNull : values[f.name]]),
  );

export async function saveResource(key: ResourceKey, id: string | null, values: Values, userId: string) {
  const { fields, sortable } = resourceOf(key);
  if (key === 'categories' && values.parentId) {
    // Ikki darajadan chuqur yoki o'ziga qaytgan daraxt menyuni buzadi
    const parent = await db.category.findUnique({ where: { id: String(values.parentId) } });
    if (!parent || parent.id === id || parent.parentId || (id && (await db.category.count({ where: { parentId: id } })))) throw new ApiError('badParent', 422);
  }
  if (key === 'coupons') values.code = String(values.code).toUpperCase().replace(/\s+/g, '');
  if (key === 'metals' || key === 'gemstones') values.code = String(values.code).toUpperCase();
  const saved = await db.$transaction(async (tx) => {
    const table = delegate(key, tx);
    const data = toDb(fields, values);
    const last = !id && sortable ? ((await table.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0) + 1 : 0;
    const row = id ? await table.update({ where: { id }, data }) : await table.create({ data: { ...data, ...(sortable && { sortOrder: last }) } });
    if (key === 'gemstones') {
      await tx.gemstonePrice.deleteMany({ where: { gemstoneId: row.id } });
      await tx.gemstonePrice.createMany({ data: (values.prices as { milliCt: number; price: number }[]).map((p) => ({ ...p, gemstoneId: row.id })) });
    }
    await audit(userId, id ? 'update' : 'create', key, row.id, values, tx);
    return row;
  });
  refreshSite();
  return { id: saved.id };
}

export async function removeResource(key: ResourceKey, id: string, userId: string) {
  const before = await delegate(key).findUnique({ where: { id } });
  if (!before) throw new ApiError('notFound', 404);
  await delegate(key).delete({ where: { id } });
  await audit(userId, 'delete', key, id, plain(before));
  refreshSite();
}

export async function reorderResource(key: ResourceKey, ids: string[], userId: string) {
  if (!resourceOf(key).sortable) throw new ApiError('validation', 422);
  await db.$transaction(ids.map((id, index) => (db[resourceOf(key).model] as typeof db.category).update({ where: { id }, data: { sortOrder: index + 1 } })));
  await audit(userId, 'reorder', key);
  refreshSite();
}

export async function saveProduct(id: string | null, input: ProductInput, userId: string) {
  const { categoryIds, variants, images, videos, frames, glbUrl, care, seoTitle, seoDescription, ...fields } = input;
  const optional = (value: { uz: string; ru: string; en: string }) => (value.uz || value.ru || value.en ? value : Prisma.DbNull);
  const [collection, gemstone, categories, before] = await Promise.all([
    fields.collectionId ? db.collection.findUnique({ where: { id: fields.collectionId } }) : null,
    fields.gemstoneId ? db.gemstone.findUnique({ where: { id: fields.gemstoneId } }) : null,
    db.category.findMany({ where: { id: { in: categoryIds } } }),
    id ? db.product.findUnique({ where: { id }, select: { publishedAt: true, models: { select: { url: true } } } }) : null,
  ]);
  if (id && !before) throw new ApiError('notFound', 404);
  const data = {
    ...fields, care: optional(care), seoTitle: optional(seoTitle), seoDescription: optional(seoDescription),
    searchText: buildSearchText([fields.name, fields.sku, collection?.name, gemstone?.name, ...categories.map((c) => c.name), ...variants.map((v) => v.sku)]),
    publishedAt: before?.publishedAt ?? (fields.status === 'ACTIVE' ? new Date() : null),
  };
  const productId = await db.$transaction(
    async (tx) => {
      const product = id ? await tx.product.update({ where: { id }, data }) : await tx.product.create({ data });
      const where = { productId: product.id };
      await tx.productCategory.deleteMany({ where });
      await tx.productCategory.createMany({ data: categories.map((c) => ({ categoryId: c.id, ...where })) });
      await tx.productImage.deleteMany({ where });
      await tx.productImage.createMany({ data: images.map((image, sortOrder) => ({ ...image, ...where, sortOrder, alt: fields.name })) });
      await tx.productVideo.deleteMany({ where });
      await tx.productVideo.createMany({ data: videos.map((video, sortOrder) => ({ ...video, ...where, sortOrder })) });
      await tx.product360Frame.deleteMany({ where });
      await tx.product360Frame.createMany({ data: frames.map((url, position) => ({ url, position, ...where })) });
      if (glbUrl !== (before?.models[0]?.url ?? null)) {
        await tx.product3DModel.deleteMany({ where });
        if (glbUrl) await tx.product3DModel.create({ data: { url: glbUrl, ...where } });
      }
      await syncVariants(tx, product.id, variants);
      await refreshProduct(product.id, tx);
      await audit(userId, id ? 'update' : 'create', 'products', product.id, { sku: fields.sku, status: fields.status, variants: variants.length }, tx);
      return product.id;
    },
    { timeout: 60_000 },
  );
  refreshSite();
  return { id: productId };
}

async function syncVariants(tx: Tx, productId: string, variants: ProductInput['variants']) {
  const keep = variants.flatMap((v) => v.id ?? []);
  const gone = await tx.productVariant.findMany({ where: { productId, id: { notIn: keep } }, select: { id: true, _count: { select: { orderItems: true } } } });
  // Buyurtmada qatnashgan variant o'chirilmaydi, sotuvdan olinadi: bekor qilinsa zaxira qaytadi
  await tx.productVariant.updateMany({ where: { id: { in: gone.filter((v) => v._count.orderItems).map((v) => v.id) } }, data: { active: false } });
  await tx.productVariant.deleteMany({ where: { id: { in: gone.filter((v) => !v._count.orderItems).map((v) => v.id) } } });
  for (const { id, quantity, quantityWas, lowStock, ...data } of variants) {
    if (!id) {
      await tx.productVariant.create({ data: { ...data, productId, inventory: { create: { quantity, lowStock, movements: { create: { delta: quantity, reason: 'INITIAL' } } } } } });
      continue;
    }
    const { count } = await tx.productVariant.updateMany({ where: { id, productId }, data });
    if (!count) throw new ApiError('notFound', 404);
    await adjustStock(tx, id, quantity - quantityWas, lowStock);
  }
}

/** Qoldiq farq bilan o'zgaradi: shu paytda bo'lgan sotuv ustidan yozib yuborilmaydi. */
export async function adjustStock(tx: Tx, variantId: string, delta: number, lowStock?: number) {
  const inventory = await tx.inventory.upsert({ where: { variantId }, update: {}, create: { variantId } });
  if (delta) {
    const { count } = await tx.inventory.updateMany({ where: { id: inventory.id, quantity: { gte: -delta } }, data: { quantity: { increment: delta } } });
    if (!count) throw new ApiError('stockChanged', 409);
    await tx.inventoryMovement.create({ data: { inventoryId: inventory.id, delta, reason: 'ADJUSTMENT' } });
  }
  if (lowStock !== undefined && lowStock !== inventory.lowStock) await tx.inventory.update({ where: { id: inventory.id }, data: { lowStock } });
}
