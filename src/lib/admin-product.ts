import { z } from 'zod';
import { pathSchema, slugSchema } from './admin-resources';

const text = (max: number) => z.string().trim().max(max, 'tooLong');
const localized = (max: number) => z.object({ uz: text(max), ru: text(max), en: text(max) });
const id = z.string().min(1, 'required').max(40);
const money = z.number({ error: 'required' }).int().min(1, 'required').max(100_000_000_000);

export const variantSchema = z.object({
  id: id.nullable(),
  sku: text(60).min(2, 'required'),
  metalId: id,
  purityId: id,
  sizeId: id.nullable(),
  weightMg: z.number({ error: 'required' }).int().min(1, 'required').max(1_000_000),
  price: money,
  oldPrice: money.nullable(),
  active: z.boolean(),
  quantity: z.number({ error: 'required' }).int().min(0).max(100_000),
  /** Sahifa ochilgandagi qoldiq: tahrir paytida sotilgan donalar yo'qolib qolmasligi uchun farq saqlanadi */
  quantityWas: z.number().int().min(0),
  lowStock: z.number({ error: 'required' }).int().min(0).max(1000),
});

export const productSchema = z
  .object({
    slug: slugSchema,
    sku: text(40).min(2, 'required'),
    name: z.object({ uz: text(160).min(2, 'required'), ru: text(160), en: text(160) }),
    description: localized(6000),
    care: localized(3000),
    status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']),
    gender: z.enum(['WOMEN', 'MEN', 'UNISEX', 'COUPLE']),
    collectionId: id.nullable(),
    gemstoneId: id.nullable(),
    stoneShape: z.string().max(20).nullable(),
    stoneMilliCt: z.number().int().min(0).max(100_000).nullable(),
    bandWidthUm: z.number().int().min(0).max(30_000).nullable(),
    isNew: z.boolean(),
    isBestseller: z.boolean(),
    isFeatured: z.boolean(),
    seoTitle: localized(160),
    seoDescription: localized(320),
    categoryIds: z.array(id).max(30),
    variants: z.array(variantSchema).max(400),
    images: z.array(z.object({ url: pathSchema, metalId: id.nullable() })).max(60),
    videos: z.array(z.object({ url: pathSchema, poster: pathSchema.nullable() })).max(5),
    frames: z.array(pathSchema).max(144),
    glbUrl: pathSchema.nullable(),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.variants.forEach((variant, index) => {
      const key = [variant.metalId, variant.purityId, variant.sizeId].join();
      if (seen.has(key)) ctx.addIssue({ code: 'custom', path: ['variants', index, 'sku'], message: 'duplicate' });
      seen.add(key);
      if (variant.oldPrice !== null && variant.oldPrice <= variant.price) ctx.addIssue({ code: 'custom', path: ['variants', index, 'oldPrice'], message: 'oldPrice' });
    });
    if (value.status === 'ACTIVE') {
      if (!value.variants.some((v) => v.active)) ctx.addIssue({ code: 'custom', path: ['variants'], message: 'needVariant' });
      if (!value.images.length) ctx.addIssue({ code: 'custom', path: ['images'], message: 'needImage' });
    }
    // 360° ko'rish kamida 12 kadrda silliq aylanadi
    if (value.frames.length && value.frames.length < 12) ctx.addIssue({ code: 'custom', path: ['frames'], message: 'needFrames' });
  });
export type ProductInput = z.infer<typeof productSchema>;
export type VariantInput = ProductInput['variants'][number];
