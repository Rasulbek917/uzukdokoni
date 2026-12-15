import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { productSchema } from '@/lib/admin-product';
import { refreshSite, saveProduct } from '@/server/admin';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { requireStaff } from '@/server/session';

type Params = { id: string };

export const PUT = route<Params>(async (request, { id }) => {
  const user = await requireStaff('ADMIN');
  return saveProduct(id, await body(request, productSchema), user.id);
});

/** Ro'yxatdan tez o'zgartirish: sotuvga chiqarish, arxivlash, belgilar */
export const PATCH = route<Params>(async (request, { id }) => {
  const user = await requireStaff('ADMIN');
  const data = await body(request, z.object({ status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']), isNew: z.boolean(), isBestseller: z.boolean(), isFeatured: z.boolean() }).partial());
  if (data.status === 'ACTIVE') {
    const product = await db.product.findUniqueOrThrow({ where: { id }, select: { publishedAt: true, _count: { select: { images: true, variants: { where: { active: true } } } } } });
    if (!product._count.images || !product._count.variants) throw new ApiError('productIncomplete', 409);
    if (!product.publishedAt) Object.assign(data, { publishedAt: new Date() });
  }
  await db.product.update({ where: { id }, data });
  await audit(user.id, 'update', 'products', id, data);
  refreshSite();
});

/** Butunlay o'chirish: faqat hech qachon sotilmagan mahsulot. Qolganlari arxivlanadi. */
export const DELETE = route<Params>(async (_request, { id }) => {
  const user = await requireStaff('ADMIN');
  if (await db.orderItem.count({ where: { variant: { productId: id } } })) throw new ApiError('soldProduct', 409);
  const product = await db.product.delete({ where: { id } });
  await audit(user.id, 'delete', 'products', id, { sku: product.sku });
  refreshSite();
});
