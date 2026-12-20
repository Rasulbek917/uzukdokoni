import 'server-only';
import type { Coupon } from '@/generated/prisma/client';
import { LOCALES, pick, type Locale, type Localized } from '@/lib/locale';
import { formatDecimal } from '@/lib/money';
import type { CartItemInput } from '@/lib/order';
import { formatSize, kindOf, type ProductKind } from '@/lib/product-kind';
import { quoteRing, ringConfigSchema, type RingConfig, type RingOptions, type RingQuote } from '@/lib/ring-config';
import type { CartLine, CartQuote } from '@/lib/types';
import { db, type Tx } from './db';
import { getRingOptions } from './ring-options';
import { getSettings } from './settings';

const SIZE: Record<Locale, string> = { uz: 'o‘lcham', ru: 'размер', en: 'size' };
const LENGTH: Record<Locale, string> = { uz: 'uzunligi', ru: 'длина', en: 'length' };
const CARAT: Record<Locale, string> = { uz: 'karat', ru: 'ct', en: 'ct' };
const localize = (build: (locale: Locale) => string) =>
  Object.fromEntries(LOCALES.map((locale) => [locale, build(locale)])) as unknown as Localized;

export const describeVariant = (v: { metal: { name: unknown }; purity: { value: number }; size: { value: number } | null }, kind: ProductKind) =>
  localize((l) =>
    [pick(v.metal.name, l), v.purity.value, v.size && `${(kind === 'ring' ? SIZE : LENGTH)[l]} ${formatSize(v.size.value, l, kind)}`].filter(Boolean).join(' · '),
  );

export function describeRing(options: RingOptions, config: RingConfig) {
  const gem = options.gemstones.find((g) => g.code === config.stone?.code);
  const metal = options.metals.find((m) => m.code === config.metal);
  return localize((l) =>
    [
      pick(metal?.name, l), config.purity, `${SIZE[l]} ${formatDecimal(config.size / 10, l)}`,
      config.stone && `${pick(gem?.name, l)} ${formatDecimal(config.stone.milliCt / 1000, l)} ${CARAT[l]}`,
      config.engraving && `«${config.engraving.text}»`,
      config.extras?.length && `+${config.extras.length} ${EXTRA[l]}`,
    ].filter(Boolean).join(' · '),
  );
}

const EXTRA: Localized = { uz: 'qo‘shimcha tosh', ru: 'доп. камней', en: 'extra stones' };
const CUSTOM_NAME: Localized = { uz: 'Maxsus uzuk', ru: 'Кольцо на заказ', en: 'Custom ring' };

export interface ResolvedLine {
  key: string;
  quantity: number;
  requested: number;
  stock: number;
  price: number;
  oldPrice: number | null;
  name: Localized;
  details: Localized;
  sku: string;
  image: string | null;
  slug: string | null;
  variantId: string | null;
  productId: string | null;
  design: { code: string; ringModelId: string; config: RingConfig; quote: RingQuote; previewUrl: string | null } | null;
}

/** Savatdagi har bir qatorni bazadagi hozirgi narx va zaxira bilan hisoblaydi. Mijoz yuborgan narx qabul qilinmaydi. */
export async function resolveItems(items: CartItemInput[], client: Tx | typeof db = db): Promise<ResolvedLine[]> {
  const variantIds = items.flatMap((item) => ('variantId' in item ? item.variantId : []));
  const codes = items.flatMap((item) => ('designCode' in item ? item.designCode : []));
  const [variants, designs, options] = await Promise.all([
    variantIds.length
      ? client.productVariant.findMany({
          where: { id: { in: variantIds }, active: true, product: { status: 'ACTIVE' } },
          include: {
            metal: true, purity: true, size: true, inventory: true,
            product: { select: { id: true, name: true, slug: true, categories: { select: { category: { select: { slug: true } } } }, images: { orderBy: { sortOrder: 'asc' }, select: { url: true, metalId: true } } } },
          },
        })
      : [],
    codes.length
      ? client.savedRingDesign.findMany({ where: { shareCode: { in: codes } }, include: { configuration: { include: { ringModel: true } } } })
      : [],
    codes.length ? getRingOptions() : null,
  ]);
  const seen = new Set<string>();
  return items.flatMap((item): ResolvedLine[] => {
    const key = 'variantId' in item ? item.variantId : item.designCode;
    if (seen.has(key)) return [];
    seen.add(key);
    if ('variantId' in item) {
      const v = variants.find((row) => row.id === item.variantId);
      if (!v) return [];
      const stock = v.inventory?.quantity ?? 0;
      const { images } = v.product;
      return [{
        key, quantity: Math.min(item.quantity, stock), requested: item.quantity, stock, price: Number(v.price),
        oldPrice: v.oldPrice === null ? null : Number(v.oldPrice), name: v.product.name as unknown as Localized, details: describeVariant(v, kindOf(v.product.categories.map((c) => c.category.slug))),
        sku: v.sku, image: (images.find((i) => i.metalId === v.metalId) ?? images[0])?.url ?? null, slug: v.product.slug,
        variantId: v.id, productId: v.product.id, design: null,
      }];
    }
    const design = designs.find((row) => row.shareCode === item.designCode);
    const config = ringConfigSchema.safeParse(design?.configuration.config);
    const quote = options && config.success ? quoteRing(options, config.data) : null;
    if (!design || !options || !config.success || !quote) return [];
    const { ringModel, previewUrl } = design.configuration;
    return [{
      key, quantity: 1, requested: 1, stock: 1, price: quote.total, oldPrice: null,
      name: localize((l) => `${CUSTOM_NAME[l]}: ${pick(ringModel.name, l)}`), details: describeRing(options, config.data),
      sku: design.shareCode, image: previewUrl ?? ringModel.image, slug: null, variantId: null, productId: null,
      design: { code: design.shareCode, ringModelId: ringModel.id, config: config.data, quote, previewUrl },
    }];
  });
}

export function couponDiscount(coupon: Coupon | null, subtotal: number): { amount: number; reason: string | null } {
  const now = new Date();
  if (!coupon?.active) return { amount: 0, reason: 'couponInvalid' };
  if ((coupon.startsAt && coupon.startsAt > now) || (coupon.endsAt && coupon.endsAt < now)) return { amount: 0, reason: 'couponExpired' };
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return { amount: 0, reason: 'couponUsed' };
  if (subtotal < Number(coupon.minSubtotal)) return { amount: 0, reason: 'couponMinimum' };
  const raw = coupon.type === 'PERCENT' ? Math.floor((subtotal * coupon.value) / 100 / 1000) * 1000 : coupon.value;
  return { amount: Math.min(subtotal, raw, coupon.maxDiscount === null ? Infinity : Number(coupon.maxDiscount)), reason: null };
}

export const findCoupon = (code: string | null | undefined, client: Tx | typeof db = db) =>
  code ? client.coupon.findUnique({ where: { code: code.trim().toUpperCase() } }) : Promise.resolve(null);

export async function deliveryPrices(payable: number): Promise<CartQuote['delivery']> {
  const { delivery } = await getSettings();
  const free = delivery.freeFrom > 0 && payable >= delivery.freeFrom;
  return { PICKUP: 0, COURIER: free ? 0 : delivery.courierPrice, REGIONAL: free ? 0 : delivery.regionalPrice };
}

export async function quoteCart(items: CartItemInput[], code: string | null | undefined, locale: Locale): Promise<CartQuote> {
  const resolved = await resolveItems(items);
  const available = resolved.filter((line) => line.quantity > 0);
  const subtotal = available.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const coupon = await findCoupon(code);
  const { amount, reason } = couponDiscount(coupon, subtotal);
  return {
    lines: available.map((line): CartLine => ({
      key: line.key, kind: line.design ? 'custom' : 'product', variantId: line.variantId, designCode: line.design?.code ?? null,
      slug: line.slug, name: line.name[locale], details: line.details[locale], sku: line.sku, image: line.image, price: line.price,
      oldPrice: line.oldPrice, quantity: line.quantity, stock: line.stock, adjusted: line.quantity < line.requested,
    })),
    removed: items.length - available.length,
    subtotal, discount: amount,
    coupon: code ? { code: code.trim().toUpperCase(), valid: reason === null, reason, minSubtotal: Number(coupon?.minSubtotal ?? 0) } : null,
    delivery: await deliveryPrices(subtotal - amount),
  };
}
