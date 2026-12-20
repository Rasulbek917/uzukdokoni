import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import type { BetaContentBlockParam, BetaMessageParam, BetaToolResultBlockParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import sharp from 'sharp';
import { z } from 'zod';
import { IMAGE_STYLE_KEYS, MARKETING_KEYS } from '@/lib/ai-center';
import { productSchema, type ProductInput } from '@/lib/admin-product';
import { STATUS, PAYMENT, PAY_STATUS, DELIVERY, PRODUCT_STATUS } from '@/lib/admin-labels';
import { SHAPE_NAMES } from '@/lib/admin-resources';
import { STONE_SHAPES } from '@/lib/ring-look';
import { ApiError } from '@/lib/api-error';
import { pick, type Localized } from '@/lib/locale';
import { NEXT_STATUS, ORDER_STATUSES, type OrderStatusId } from '@/lib/order';
import { normalizeText } from '@/lib/search-text';
import { refreshSite, saveProduct } from './admin';
import { PERIODS, sendReport, snapshot } from './admin-ai';
import { aiProviders, callGemini, CLAUDE_MODEL, geminiUsage, jsonSchemaOf, logAi, type AiProvider } from './ai';
import { aiStatus, assignImage, businessData, customerData, describeProduct, generateImage, imageUrl, inventoryData, marketing, persistImage, productFacts } from './ai-center';
import { audit } from './audit';
import { refreshProduct } from './catalog';
import { db } from './db';
import { env } from './env';
import { regionName } from './order-view';
import { changeStatus, lockOrder } from './orders';
import { today } from './reports';

/*
 * Admin agenti: bitta chat orqali do'konni boshqaradi.
 * Model o'zi vosita (tool) tanlaydi: buyurtmalarni ko'radi va holatini o'zgartiradi, mahsulot qo'shadi/tahrirlaydi,
 * rasm va 360° kadrlarni biriktiradi, tahlil qiladi va Telegramga hisobot yuboradi.
 * Har vosita mavjud server funksiyalarini chaqiradi: tekshiruv, audit va sayt yangilanishi odatdagidek ishlaydi.
 */

export interface AgentUser {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
}

/** UI uchun: chatda ko'rsatiladigan amal, rasm va havolalar. */
export interface AgentAction {
  name: string;
  label: string;
  ok: boolean;
  detail?: string | undefined;
}
export interface AgentImage {
  id: string;
  url: string;
  caption: string;
}
export interface AgentLink {
  href: string;
  label: string;
}
export interface AgentReply {
  reply: string;
  actions: AgentAction[];
  images: AgentImage[];
  links: AgentLink[];
  provider: AiProvider | null;
}

interface Context {
  user: AgentUser;
  admin: boolean;
  actions: AgentAction[];
  images: AgentImage[];
  links: AgentLink[];
}

const money = (value: number | bigint) => `${String(value).replace(/\B(?=(\d{3})+$)/g, ' ')} so'm`;
const grams = (mg: number) => Math.round(mg) / 1000;
const addLink = (ctx: Context, href: string, label: string) => {
  if (!ctx.links.some((link) => link.href === href)) ctx.links.push({ href, label });
};

// ───────────── Vositalar ─────────────

interface Tool<S extends z.ZodType> {
  label: string;
  description: string;
  schema: S;
  /** Faqat ADMIN (mahsulot va katalogni o'zgartiradi) */
  admin?: boolean;
  run: (args: z.output<S>, ctx: Context) => Promise<unknown>;
}
const tool = <S extends z.ZodType>(definition: Tool<S>) => definition;

const orderRef = z.string().trim().min(1).max(40).describe('Buyurtma raqami (masalan 10023) yoki id');
const id = z.string().trim().min(1).max(40);

async function findOrder(ref: string) {
  const clean = ref.replace(/^#/, '');
  const order = await db.order.findFirst({ where: { OR: [{ id: clean }, { number: clean }] }, select: { id: true } });
  if (!order) throw new ApiError('notFound', 404);
  return order.id;
}

/** Mahsulotning tahrir shakli (admin sahifasidagi bilan bir xil). */
async function productInput(productId: string): Promise<ProductInput> {
  const order = { sortOrder: 'asc' } as const;
  const product = await db.product.findUnique({
    where: { id: productId },
    include: { categories: true, images: { orderBy: order }, videos: { orderBy: order }, frames: { orderBy: { position: 'asc' } }, models: { where: { active: true }, take: 1 }, variants: { include: { inventory: true } } },
  });
  if (!product) throw new ApiError('notFound', 404);
  const texts = (value: unknown) => ({ uz: '', ru: '', en: '', ...(value as Localized | null) });
  return {
    slug: product.slug, sku: product.sku, name: texts(product.name), description: texts(product.description), care: texts(product.care), status: product.status, gender: product.gender,
    collectionId: product.collectionId, gemstoneId: product.gemstoneId, stoneShape: product.stoneShape, stoneMilliCt: product.stoneMilliCt, bandWidthUm: product.bandWidthUm,
    isNew: product.isNew, isBestseller: product.isBestseller, isFeatured: product.isFeatured, seoTitle: texts(product.seoTitle), seoDescription: texts(product.seoDescription),
    categoryIds: product.categories.map((c) => c.categoryId), images: product.images.map(({ url, metalId }) => ({ url, metalId })), videos: product.videos.map(({ url, poster }) => ({ url, poster })),
    frames: product.frames.map((f) => f.url), glbUrl: product.models[0]?.url ?? null,
    variants: product.variants.map((v) => ({
      id: v.id, sku: v.sku, metalId: v.metalId, purityId: v.purityId, sizeId: v.sizeId, weightMg: v.weightMg, price: Number(v.price), oldPrice: v.oldPrice === null ? null : Number(v.oldPrice),
      active: v.active, quantity: v.inventory?.quantity ?? 0, quantityWas: v.inventory?.quantity ?? 0, lowStock: v.inventory?.lowStock ?? 2,
    })),
  };
}

/** Tekshiruvdan o'tmasa, AI tushunadigan qisqa sabab qaytariladi. */
function checked(input: ProductInput) {
  const parsed = productSchema.safeParse(input);
  if (parsed.success) return parsed.data;
  const issues = parsed.error.issues.slice(0, 6).map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  throw new AgentError(`Mahsulot tekshiruvdan o'tmadi — ${issues.join('; ')}`);
}

class AgentError extends Error {}

const slugOf = (text: string) =>
  normalizeText(text).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'mahsulot';

async function uniqueSlug(name: string) {
  const base = slugOf(name);
  const taken = await db.product.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } });
  const set = new Set(taken.map((row) => row.slug));
  if (!set.has(base)) return base;
  for (let i = 2; ; i++) if (!set.has(`${base}-${i}`)) return `${base}-${i}`;
}

const newSku = () => `AI-${Date.now().toString(36).slice(-5).toUpperCase()}${Math.floor(Math.random() * 36).toString(36).toUpperCase()}`;

const variantInput = z.object({
  metalId: id.describe('reference_data → metals[].id'),
  purityId: id.describe('reference_data → purities[].id'),
  sizeId: id.nullable().optional().describe('Uzuk o‘lchami id (boshqa buyumlarda null)'),
  weightGrams: z.number().positive().max(1000).describe('Og‘irlik, gramm'),
  price: z.number().int().min(1).describe('Narx, so‘m'),
  oldPrice: z.number().int().min(1).nullable().optional().describe('Chegirmadan oldingi narx, so‘m'),
  quantity: z.number().int().min(0).max(100_000).default(1).describe('Ombordagi soni'),
});

const TOOLS = {
  shop_overview: tool({
    label: 'Savdo ko‘rsatkichlari',
    description: 'Tanlangan davr bo‘yicha savdo: tushum va o‘zgarishi, sotilgan/joylangan buyurtmalar, o‘rtacha chek, kunlar kesimi, top mahsulotlar, kategoriyalar, hududlar, kutayotgan yangi buyurtmalar. Kunlik savdo tahlili uchun period=today.',
    schema: z.object({ period: z.enum(PERIODS) }),
    run: async ({ period }) => {
      const data = await snapshot(period);
      return { ...data, period: undefined, top: data.top.map(({ image: _image, ...rest }) => rest) };
    },
  }),
  analytics: tool({
    label: 'Chuqur tahlil',
    description: 'business: 30 kunlik tushum va oldingi 30 kun, 6 oy, 7 kunlik prognoz, top va sekin sotilayotgan mahsulotlar. customers: 90 kunlik takroriy xaridorlar, hududlar, hafta kunlari, to‘lov va yetkazish usullari. inventory: tugagan va kam qolgan mahsulotlar.',
    schema: z.object({ section: z.enum(['business', 'customers', 'inventory']) }),
    run: async ({ section }) => (section === 'business' ? businessData() : section === 'customers' ? customerData() : inventoryData()),
  }),
  list_orders: tool({
    label: 'Buyurtmalar ro‘yxati',
    description: 'Buyurtmalarni ko‘rish. status bo‘yicha filtr (ACTIVE = yakunlanmagan hammasi), qidiruv raqam/telefon/ism bo‘yicha.',
    schema: z.object({
      status: z.enum([...ORDER_STATUSES, 'ACTIVE']).optional(),
      search: z.string().trim().max(60).optional(),
      limit: z.number().int().min(1).max(30).default(10),
    }),
    run: async ({ status, search, limit }) => {
      const digits = search?.replace(/\D/g, '');
      const rows = await db.order.findMany({
        where: {
          ...(status === 'ACTIVE' ? { status: { notIn: ['DELIVERED', 'CANCELLED'] } } : status ? { status } : {}),
          ...(search ? { OR: [{ number: { contains: search.replace(/^#/, '') } }, { customerName: { contains: search, mode: 'insensitive' } }, ...(digits && digits.length >= 4 ? [{ phone: { contains: digits } }] : [])] } : {}),
        },
        orderBy: { createdAt: 'desc' }, take: limit,
        select: { id: true, number: true, status: true, customerName: true, phone: true, total: true, paymentMethod: true, paymentStatus: true, deliveryMethod: true, region: true, createdAt: true, items: { select: { name: true, quantity: true } } },
      });
      return rows.map((o) => ({
        id: o.id, number: o.number, status: o.status, holat: STATUS[o.status], mijoz: o.customerName, telefon: o.phone, jami: money(o.total),
        tolov: `${PAYMENT[o.paymentMethod]} · ${PAY_STATUS[o.paymentStatus]}`, yetkazish: DELIVERY[o.deliveryMethod], hudud: regionName(o.region, 'uz') ?? undefined,
        vaqt: o.createdAt.toISOString(), mahsulotlar: o.items.map((item) => `${pick(item.name, 'uz')} ×${item.quantity}`), keyingiHolatlar: NEXT_STATUS[o.status],
      }));
    },
  }),
  get_order: tool({
    label: 'Buyurtma tafsiloti',
    description: 'Bitta buyurtmaning to‘liq ma’lumoti: mahsulotlar, manzil, to‘lov, izoh, holatlar tarixi.',
    schema: z.object({ order: orderRef }),
    run: async ({ order }, ctx) => {
      const o = await db.order.findUniqueOrThrow({
        where: { id: await findOrder(order) },
        include: { items: true, history: { orderBy: { createdAt: 'asc' } }, store: { select: { name: true } } },
      });
      addLink(ctx, `/admin/orders/${o.id}`, `Buyurtma #${o.number}`);
      return {
        id: o.id, number: o.number, status: o.status, holat: STATUS[o.status], keyingiHolatlar: NEXT_STATUS[o.status], mijoz: o.customerName, telefon: o.phone,
        yetkazish: DELIVERY[o.deliveryMethod], manzil: [regionName(o.region, 'uz'), o.district, o.street, o.landmark].filter(Boolean).join(', ') || undefined, dokon: o.store ? pick(o.store.name, 'uz') : undefined,
        tolov: `${PAYMENT[o.paymentMethod]} · ${PAY_STATUS[o.paymentStatus]}`, summa: money(o.subtotal), chegirma: o.discount ? money(o.discount) : undefined, yetkazishNarxi: o.deliveryPrice ? money(o.deliveryPrice) : undefined, jami: money(o.total),
        mijozIzohi: o.comment ?? undefined, menejerIzohi: o.managerNote ?? undefined, vaqt: o.createdAt.toISOString(),
        mahsulotlar: o.items.map((item) => ({ nom: pick(item.name, 'uz'), sku: item.sku, soni: item.quantity, narx: money(item.price) })),
        tarix: o.history.map((h) => ({ holat: STATUS[h.status], kim: h.actorName, izoh: h.note, vaqt: h.createdAt.toISOString() })),
      };
    },
  }),
  update_order_status: tool({
    label: 'Buyurtma holati',
    description: 'Buyurtma holatini o‘zgartiradi. «Qabul qilish» = CONFIRMED. Faqat keyingiHolatlar ichidagisiga o‘tadi. CANCELLED faqat admin aniq tasdiqlagandan keyin.',
    schema: z.object({ order: orderRef, status: z.enum(ORDER_STATUSES), note: z.string().trim().max(500).optional() }),
    run: async ({ order, status, note }, ctx) => {
      const orderId = await findOrder(order);
      const result = await db.$transaction(async (tx) => {
        const locked = await lockOrder(tx, orderId);
        if (!NEXT_STATUS[locked.status].includes(status as OrderStatusId))
          throw new AgentError(`«${STATUS[locked.status]}» holatidan «${STATUS[status]}»ga o‘tib bo‘lmaydi. Mumkin: ${NEXT_STATUS[locked.status].map((s) => STATUS[s]).join(', ') || 'yo‘q'}`);
        await changeStatus(tx, locked, status, ctx.user.name ?? ctx.user.email, note);
        await audit(ctx.user.id, 'status', 'orders', orderId, { status, note, via: 'ai' }, tx);
        return { number: locked.number, from: STATUS[locked.status], to: STATUS[status] };
      }, { timeout: 20_000 });
      if (status === 'CANCELLED') refreshSite();
      addLink(ctx, `/admin/orders/${orderId}`, `Buyurtma #${result.number}`);
      return { ok: true, ...result };
    },
  }),
  search_products: tool({
    label: 'Mahsulot qidirish',
    description: 'Mahsulotlarni nom, SKU, kategoriya, kolleksiya bo‘yicha qidiradi. Bo‘sh query — oxirgi qo‘shilganlar.',
    schema: z.object({ query: z.string().trim().max(80).optional(), status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(), limit: z.number().int().min(1).max(30).default(10) }),
    run: async ({ query, status, limit }) => {
      const words = query ? normalizeText(query).split(' ').filter(Boolean) : [];
      const rows = await db.product.findMany({
        where: { ...(status ? { status } : {}), AND: words.map((word) => ({ searchText: { contains: word } })) },
        orderBy: { updatedAt: 'desc' }, take: limit,
        select: { id: true, name: true, sku: true, slug: true, status: true, minPrice: true, inStock: true, _count: { select: { images: true, frames: true, variants: true } } },
      });
      return rows.map((p) => ({ id: p.id, nom: pick(p.name, 'uz'), sku: p.sku, slug: p.slug, holat: PRODUCT_STATUS[p.status], narxdan: p.minPrice ? money(p.minPrice) : undefined, omborda: p.inStock, rasmlar: p._count.images, kadrlar360: p._count.frames, variantlar: p._count.variants }));
    },
  }),
  get_product: tool({
    label: 'Mahsulot ma’lumoti',
    description: 'Mahsulotning to‘liq ma’lumoti: faktlar, holat, rasmlar, 360° kadrlar soni, variantlar (id, narx, qoldiq).',
    schema: z.object({ productId: id }),
    run: async ({ productId }, ctx) => {
      const [{ facts }, product] = await Promise.all([
        productFacts(productId),
        db.product.findUniqueOrThrow({
          where: { id: productId },
          select: { slug: true, status: true, images: { orderBy: { sortOrder: 'asc' }, select: { url: true } }, _count: { select: { frames: true } }, variants: { include: { metal: true, purity: true, size: true, inventory: true } } },
        }),
      ]);
      addLink(ctx, `/admin/products/${productId}`, `${String(facts.nomi ?? 'Mahsulot')} — tahrirlash`);
      return {
        id: productId, slug: product.slug, holat: product.status, sahifa: `/product/${product.slug}`, faktlar: facts, rasmlar: product.images.map((i) => i.url), kadrlar360: product._count.frames,
        variantlar: product.variants.map((v) => ({ variantId: v.id, sku: v.sku, metall: pick(v.metal.name, 'uz'), proba: v.purity.value, olcham: v.size ? v.size.value / 10 : undefined, gramm: grams(v.weightMg), narx: Number(v.price), eskiNarx: v.oldPrice === null ? undefined : Number(v.oldPrice), qoldiq: v.inventory?.quantity ?? 0, faol: v.active })),
      };
    },
  }),
  reference_data: tool({
    label: 'Katalog ma’lumotlari',
    description: 'Mahsulot yaratish/tahrirlash uchun id’lar: kategoriyalar, kolleksiyalar, metallar, probalar, uzuk o‘lchamlari, toshlar, tosh shakllari.',
    schema: z.object({}),
    run: async () => {
      const order = { sortOrder: 'asc' } as const;
      const [categories, collections, metals, purities, sizes, gemstones] = await Promise.all([
        db.category.findMany({ where: { active: true }, orderBy: order, select: { id: true, name: true, parentId: true } }),
        db.collection.findMany({ where: { active: true }, orderBy: order, select: { id: true, name: true } }),
        db.metal.findMany({ where: { active: true }, orderBy: order, select: { id: true, name: true } }),
        db.goldPurity.findMany({ where: { active: true }, orderBy: { value: 'asc' }, select: { id: true, value: true, pricePerGram: true } }),
        db.ringSize.findMany({ where: { active: true }, orderBy: { value: 'asc' }, select: { id: true, value: true } }),
        db.gemstone.findMany({ where: { active: true }, orderBy: order, select: { id: true, name: true } }),
      ]);
      return {
        categories: categories.map((c) => ({ id: c.id, name: pick(c.name, 'uz'), sub: Boolean(c.parentId) })),
        collections, metals: metals.map((m) => ({ id: m.id, name: pick(m.name, 'uz') })),
        purities: purities.map((p) => ({ id: p.id, value: p.value, grammNarxi: Number(p.pricePerGram) })),
        sizes: sizes.map((s) => ({ id: s.id, value: s.value / 10 })), gemstones: gemstones.map((g) => ({ id: g.id, name: pick(g.name, 'uz') })),
        stoneShapes: STONE_SHAPES.map((code) => ({ code, name: SHAPE_NAMES[code] })),
      };
    },
  }),
  create_product: tool({
    label: 'Mahsulot yaratish',
    admin: true,
    description: 'Yangi mahsulot yaratadi (odatda DRAFT). Kamida bitta variant: metall, proba, og‘irlik, narx. Rasmlar uchun chatga biriktirilgan rasm id’lari (imageIds) ishlatiladi. Sotuvga (ACTIVE) chiqarish uchun rasm va variant shart.',
    schema: z.object({
      name: z.string().trim().min(2).max(160).describe('O‘zbekcha nom'),
      description: z.string().trim().max(6000).optional().describe('O‘zbekcha tavsif (faqat admin aytgan faktlar)'),
      gender: z.enum(['WOMEN', 'MEN', 'UNISEX', 'COUPLE']).default('WOMEN'),
      categoryIds: z.array(id).max(10).default([]),
      collectionId: id.nullable().optional(),
      gemstoneId: id.nullable().optional(),
      stoneShape: z.enum(STONE_SHAPES).nullable().optional(),
      stoneCarat: z.number().min(0).max(100).nullable().optional(),
      bandWidthMm: z.number().min(0).max(30).nullable().optional(),
      variants: z.array(variantInput).min(1).max(40),
      imageIds: z.array(id).max(20).default([]),
      status: z.enum(['DRAFT', 'ACTIVE']).default('DRAFT'),
      isNew: z.boolean().default(true),
    }),
    run: async (args, ctx) => {
      const sku = newSku();
      const images: { url: string; metalId: null }[] = [];
      for (const imageId of args.imageIds) images.push({ url: await persistImage(imageId), metalId: null });
      const empty = { uz: '', ru: '', en: '' };
      const input = checked({
        slug: await uniqueSlug(args.name), sku, name: { ...empty, uz: args.name }, description: { ...empty, uz: args.description ?? '' }, care: empty, status: args.status, gender: args.gender,
        collectionId: args.collectionId ?? null, gemstoneId: args.gemstoneId ?? null, stoneShape: args.stoneShape ?? null,
        stoneMilliCt: args.stoneCarat == null ? null : Math.round(args.stoneCarat * 1000), bandWidthUm: args.bandWidthMm == null ? null : Math.round(args.bandWidthMm * 1000),
        isNew: args.isNew, isBestseller: false, isFeatured: false, seoTitle: empty, seoDescription: empty, categoryIds: args.categoryIds,
        variants: args.variants.map((v, index) => ({
          id: null, sku: `${sku}-${index + 1}`, metalId: v.metalId, purityId: v.purityId, sizeId: v.sizeId ?? null, weightMg: Math.round(v.weightGrams * 1000),
          price: v.price, oldPrice: v.oldPrice ?? null, active: true, quantity: v.quantity, quantityWas: 0, lowStock: 2,
        })),
        images, videos: [], frames: [], glbUrl: null,
      });
      const { id: productId } = await saveProduct(null, input, ctx.user.id);
      await db.aiImage.updateMany({ where: { id: { in: args.imageIds } }, data: { productId } });
      addLink(ctx, `/admin/products/${productId}`, `${args.name} — tahrirlash`);
      if (input.status === 'ACTIVE') addLink(ctx, `/product/${input.slug}`, `${args.name} — saytda`);
      return { ok: true, productId, slug: input.slug, sku, status: input.status };
    },
  }),
  update_product: tool({
    label: 'Mahsulotni tahrirlash',
    admin: true,
    description: 'Mavjud mahsulotni o‘zgartiradi: nom/tavsif/SEO (o‘zbekcha), holat (DRAFT/ACTIVE/ARCHIVED), belgilar, kategoriyalar, variant narxi/qoldig‘i/faolligi, yangi variant qo‘shish. Faqat berilgan maydonlar o‘zgaradi.',
    schema: z.object({
      productId: id,
      name: z.string().trim().min(2).max(160).optional(),
      description: z.string().trim().max(6000).optional(),
      seoTitle: z.string().trim().max(160).optional(),
      seoDescription: z.string().trim().max(320).optional(),
      status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
      gender: z.enum(['WOMEN', 'MEN', 'UNISEX', 'COUPLE']).optional(),
      isNew: z.boolean().optional(),
      isBestseller: z.boolean().optional(),
      isFeatured: z.boolean().optional(),
      categoryIds: z.array(id).max(10).optional(),
      variants: z.array(z.object({
        variantId: id,
        price: z.number().int().min(1).optional(),
        oldPrice: z.number().int().min(1).nullable().optional().describe('null — chegirmani olib tashlash'),
        quantity: z.number().int().min(0).max(100_000).optional(),
        active: z.boolean().optional(),
      })).max(60).optional(),
      addVariants: z.array(variantInput).max(20).optional(),
    }),
    run: async (args, ctx) => {
      const input = await productInput(args.productId);
      const text = (current: { uz: string; ru: string; en: string }, uz: string | undefined) => (uz === undefined ? current : { ...current, uz });
      input.name = text(input.name, args.name);
      input.description = text(input.description, args.description);
      input.seoTitle = text(input.seoTitle, args.seoTitle);
      input.seoDescription = text(input.seoDescription, args.seoDescription);
      for (const key of ['status', 'gender', 'isNew', 'isBestseller', 'isFeatured', 'categoryIds'] as const)
        if (args[key] !== undefined) (input as Record<string, unknown>)[key] = args[key];
      for (const change of args.variants ?? []) {
        const variant = input.variants.find((v) => v.id === change.variantId);
        if (!variant) throw new AgentError(`Variant topilmadi: ${change.variantId}`);
        if (change.price !== undefined) variant.price = change.price;
        if (change.oldPrice !== undefined) variant.oldPrice = change.oldPrice;
        if (change.quantity !== undefined) variant.quantity = change.quantity;
        if (change.active !== undefined) variant.active = change.active;
      }
      (args.addVariants ?? []).forEach((v, index) => {
        input.variants.push({
          id: null, sku: `${input.sku}-${input.variants.length + index + 1}-${Math.floor(Math.random() * 1296).toString(36).toUpperCase()}`, metalId: v.metalId, purityId: v.purityId, sizeId: v.sizeId ?? null,
          weightMg: Math.round(v.weightGrams * 1000), price: v.price, oldPrice: v.oldPrice ?? null, active: true, quantity: v.quantity, quantityWas: 0, lowStock: 2,
        });
      });
      await saveProduct(args.productId, checked(input), ctx.user.id);
      addLink(ctx, `/admin/products/${args.productId}`, `${input.name.uz} — tahrirlash`);
      if (input.status === 'ACTIVE') addLink(ctx, `/product/${input.slug}`, `${input.name.uz} — saytda`);
      return { ok: true, status: input.status };
    },
  }),
  add_product_images: tool({
    label: 'Rasm biriktirish',
    admin: true,
    description: 'Chatdagi rasm(lar)ni (yuklangan yoki AI yaratgan, imageIds) mahsulotga qo‘yadi. mode=main — birinchi (asosiy) rasm, gallery — galereya oxiriga.',
    schema: z.object({ productId: id, imageIds: z.array(id).min(1).max(20), mode: z.enum(['main', 'gallery']).default('gallery') }),
    run: async ({ productId, imageIds, mode }, ctx) => {
      // Asosiy qilinsa, ro'yxatdagi birinchisi eng oldinda turishi uchun teskari tartibda qo'yiladi
      const ordered = mode === 'main' ? [...imageIds].reverse() : imageIds;
      for (const imageId of ordered) await assignImage({ imageId, productId, mode }, ctx.user.id);
      addLink(ctx, `/admin/products/${productId}`, 'Mahsulotni ochish');
      return { ok: true, added: imageIds.length };
    },
  }),
  set_360_frames: tool({
    label: '360° aylanish',
    admin: true,
    description: 'Mahsulotga 360° aylanadigan ko‘rinish qo‘yadi: chatdagi kadrlar (videodan ajratilgan yoki atrofidan olingan rasmlar) tartib bilan. Kamida 12 kadr. Eski kadrlar almashtiriladi.',
    schema: z.object({ productId: id, imageIds: z.array(id).min(12).max(144) }),
    run: async ({ productId, imageIds }, ctx) => {
      const product = await db.product.findUnique({ where: { id: productId }, select: { id: true, slug: true } });
      if (!product) throw new ApiError('notFound', 404);
      const urls: string[] = [];
      for (const imageId of imageIds) urls.push(await persistImage(imageId, 'frame'));
      await db.$transaction(async (tx) => {
        await tx.product360Frame.deleteMany({ where: { productId } });
        await tx.product360Frame.createMany({ data: urls.map((url, position) => ({ url, position, productId })) });
        await tx.aiImage.updateMany({ where: { id: { in: imageIds } }, data: { productId } });
        await refreshProduct(productId, tx);
      });
      await audit(ctx.user.id, 'ai.frames', 'product', productId, { frames: urls.length });
      refreshSite();
      addLink(ctx, `/product/${product.slug}`, 'Saytda 360° ko‘rish');
      return { ok: true, frames: urls.length };
    },
  }),
  generate_product_image: tool({
    label: 'AI rasm yaratish',
    admin: true,
    description: 'Fotorealistik mahsulot rasmi (Gemini). Asl dizayn saqlanadi: manba sifatida chatdagi rasm (sourceImageId) yoki mahsulotning birinchi rasmi olinadi. style: white (oq fon), ivory, dark, macro, model (qo‘lda/bo‘yinda), catalog. Natija chatda ko‘rinadi; mahsulotga qo‘yish uchun keyin add_product_images.',
    schema: z.object({ productId: id.optional(), sourceImageId: id.optional(), style: z.enum(IMAGE_STYLE_KEYS), note: z.string().trim().max(300).default('') }),
    run: async ({ productId, sourceImageId, style, note }, ctx) => {
      let upload: Buffer | null = null;
      let sourceUrl: string | null = null;
      if (sourceImageId) {
        const source = await db.aiImage.findUnique({ where: { id: sourceImageId }, select: { data: true } });
        if (!source) throw new ApiError('notFound', 404);
        upload = Buffer.from(source.data);
      } else if (productId) {
        sourceUrl = (await db.productImage.findFirst({ where: { productId }, orderBy: { sortOrder: 'asc' }, select: { url: true } }))?.url ?? null;
      }
      const image = await generateImage({ productId: productId ?? null, sourceUrl, style, note }, upload, ctx.user.id);
      ctx.images.push({ id: image.id, url: image.url, caption: `AI rasm · ${style}` });
      return { ok: true, imageId: image.id, url: image.url, reference: image.reference };
    },
  }),
  write_description: tool({
    label: 'Tavsif yozish',
    description: 'Mahsulot uchun o‘zbekcha qisqa va to‘liq tavsif, SEO sarlavha/tavsif — faqat bazadagi faktlardan. Saqlash uchun keyin update_product.',
    schema: z.object({ productId: id }),
    run: async ({ productId }) => {
      const { provider: _provider, facts: _facts, ...draft } = await describeProduct(productId);
      return draft;
    },
  }),
  marketing_text: tool({
    label: 'Marketing matni',
    description: 'Marketing matnlari: instagram, ad (reklama), titles (nom variantlari), telegram, campaign (aksiya g‘oyalari), seasonal (bayram/mavsum takliflari). productId ixtiyoriy.',
    schema: z.object({ tool: z.enum(MARKETING_KEYS), productId: id.optional(), brief: z.string().trim().max(500).default('') }),
    run: async ({ tool: kind, productId, brief }) => {
      const { provider: _provider, ...result } = await marketing(kind, productId ?? null, brief);
      return result;
    },
  }),
  send_telegram_report: tool({
    label: 'Telegram hisobot',
    description: 'Admin Telegram chatlariga hisobot yuboradi: davr grafigi, top mahsulotlar rasmlari va siz yozgan tahlil matni (text). Avval shop_overview bilan raqamlarni oling.',
    schema: z.object({ period: z.enum(PERIODS), text: z.string().trim().min(10).max(3500) }),
    run: async ({ period, text }) => {
      if (!env.telegram) throw new AgentError('Telegram bot ulanmagan (TELEGRAM_BOT_TOKEN yo‘q)');
      const sent = await sendReport(period, text);
      return { ok: true, chats: sent };
    },
  }),
} satisfies Record<string, Tool<z.ZodType>>;

type ToolName = keyof typeof TOOLS;
const TOOL_NAMES = Object.keys(TOOLS) as ToolName[];

const ERROR_TEXT: Record<string, string> = {
  notFound: 'topilmadi', forbidden: 'ruxsat yo‘q', aiQuota: 'Rasm modeli kvotasi yo‘q: Google AI Studio’da shu kalit loyihasi uchun billing yoqilishi kerak',
  aiOff: 'AI ulanmagan', aiDailyLimit: 'Bugungi tekin rasm limiti tugadi (Cloudflare): ertaga soat 05:00 dan keyin qayta urinib ko‘ring', aiFailed: 'AI xizmati javob bermadi', aiRefused: 'AI xavfsizlik filtri rad etdi', badFile: 'rasm o‘qilmadi', badTransition: 'bu holatga o‘tib bo‘lmaydi',
  validation: 'ma’lumot yetarli emas',
};

/** Vositani bajaradi; natija model uchun JSON, xato bo'lsa sababi bilan. */
async function runTool(name: string, raw: unknown, ctx: Context): Promise<Record<string, unknown>> {
  const definition = TOOLS[name as ToolName] as Tool<z.ZodType> | undefined;
  if (!definition) return { error: `Noma’lum vosita: ${name}` };
  const parsed = definition.schema.safeParse(raw ?? {});
  if (!parsed.success) return { error: `Noto‘g‘ri argumentlar: ${parsed.error.issues.slice(0, 4).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}` };
  if (definition.admin && !ctx.admin) {
    ctx.actions.push({ name, label: definition.label, ok: false, detail: 'Ruxsat yo‘q' });
    return { error: 'Bu amal uchun ADMIN roli kerak' };
  }
  try {
    const result = await definition.run(parsed.data, ctx);
    if (name !== 'reference_data' && !name.startsWith('get_') && !name.startsWith('list_') && !name.startsWith('search_') && name !== 'shop_overview' && name !== 'analytics')
      ctx.actions.push({ name, label: definition.label, ok: true });
    return { result };
  } catch (error) {
    const message = error instanceof AgentError ? error.message : error instanceof ApiError ? (ERROR_TEXT[error.code] ?? error.code) : 'kutilmagan xato';
    if (!(error instanceof AgentError) && !(error instanceof ApiError)) console.error(`[agent] ${name}:`, error);
    ctx.actions.push({ name, label: definition.label, ok: false, detail: message });
    return { error: message };
  }
}

const resultText = (value: unknown) => {
  const text = JSON.stringify(value);
  return text.length > 14_000 ? `${text.slice(0, 14_000)}…(qisqartirildi)` : text;
};

// ───────────── Ko'rsatma ─────────────

async function systemPrompt(user: AgentUser, admin: boolean) {
  const status = await aiStatus();
  return `You are the AI operator of a premium jewelry store's admin panel (rings, necklaces, earrings in gold). You work like a capable assistant who can actually operate the panel through tools.
Always reply in Uzbek (Latin script), short and clear, in a calm professional tone. Use plain text: short paragraphs, "- " lists, **bold** for key numbers. Money in so'm with spaces (1 250 000 so'm).

Today: ${today()} (Asia/Tashkent). Staff: ${user.name ?? user.email} (${user.role}).${admin ? '' : ' This user is a MANAGER: product/catalog changes are not allowed — say so if asked.'}

How you work:
- Get facts with tools before answering. Never invent numbers, products, orders, prices or specs. When you analyse, show the figures you relied on and say plainly when data is thin. Forecasts are estimates, not guarantees.
- Act directly on clear requests ("buyurtmani qabul qil" = status CONFIRMED; "omborga 5 ta qo'sh" etc.). Find the right record first (list_orders / search_products / get_product); if several match, ask which one.
- Ask for confirmation first (describe exactly what will change and wait for "ha") before: cancelling an order, archiving a product, changing prices, or changing more than 3 records at once. Do it only after the user confirms in a later message.
- Creating a product: you need name, metal, purity, weight and price (and size for rings). Use reference_data for ids. If something required is missing, ask in one short message; do not guess values. Create as DRAFT unless the user asks to publish; publishing (ACTIVE) needs at least one image and a priced variant. Do not invent descriptions — write only from what the user said, or use write_description later.
- Images the user attaches arrive with ids ("rasm id"). Use them for create_product.imageIds, add_product_images, or as sourceImageId for generate_product_image.
- 3D / 360° rotation: the site shows a 360° spin from ordered frames (min 12). Frames extracted from a video the user attached arrive as "kadr id" list — pass them all, in order, to set_360_frames. One single photo cannot become a true 360°: say so honestly and ask for a short video turning around the item (or 12+ photos from around it). generate_product_image can make studio shots but not a real 360°.
- AI image generation: ${status.cloudflare ? 'Gemini if billing allows, otherwise the free Cloudflare FLUX.2 klein model (about 80 images/day; the reference is downscaled to 512 px, so fine stones/engravings may be less exact — tell the user to check the result before putting it on the product).' : `model ${status.gemini.imageModel ?? 'yo‘q'}.`}${status.imageQuota ? ' The last attempt failed with a quota error: the Google key has no image quota until billing is enabled in Google AI Studio — mention this if it fails again.' : ''} Never present a generated image as a real photo.
- Telegram: send_telegram_report sends the chart + your analysis to admin chats${env.telegram ? '' : ' (bot is NOT configured — explain)'}.
- After actions, confirm briefly what changed (with order number / product name). If a tool returns an error, explain it in simple words and suggest the next step.`;
}

// ───────────── Suhbat ─────────────

export interface AgentTurn {
  role: 'user' | 'assistant';
  content: string;
  images?: string[] | undefined;
  frames?: string[] | undefined;
}

/** Biriktirmalar matnda id bilan ko'rsatiladi: model ularni vositalarga uzatadi. */
const turnText = (turn: AgentTurn) =>
  [
    turn.content,
    turn.images?.length ? `[Biriktirilgan rasmlar — rasm id: ${turn.images.join(', ')}]` : '',
    turn.frames?.length ? `[Videodan ${turn.frames.length} ta kadr, tartib bilan — kadr id: ${turn.frames.join(', ')}]` : '',
  ].filter(Boolean).join('\n');

/** Oxirgi xabardagi rasmlarni model ko'rishi uchun (kichraytirilgan JPEG). */
async function visuals(turn: AgentTurn) {
  const ids = [...(turn.images ?? []).slice(0, 4), ...(turn.frames?.length ? [turn.frames[0]!] : [])];
  if (!ids.length) return [];
  const rows = await db.aiImage.findMany({ where: { id: { in: ids } }, select: { id: true, data: true } });
  return Promise.all(rows.map(async (row) => (await sharp(Buffer.from(row.data)).resize(1024, 1024, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer()).toString('base64')));
}

const MAX_STEPS = 12;

type GeminiPart = { text?: string; thought?: boolean; thoughtSignature?: string; functionCall?: { id?: string; name: string; args?: Record<string, unknown> }; [key: string]: unknown };
interface GeminiContent { role: 'user' | 'model'; parts: GeminiPart[] }

async function runGemini(system: string, turns: AgentTurn[], pictures: string[], ctx: Context): Promise<string> {
  const model = env.gemini!.agentModel;
  const contents: GeminiContent[] = turns.map((turn, index) => ({
    role: turn.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: turnText(turn) }, ...(index === turns.length - 1 ? pictures.map((data) => ({ inlineData: { mimeType: 'image/jpeg', data } })) : [])],
  }));
  const declarations = TOOL_NAMES.map((name) => ({ name, description: TOOLS[name].description, parametersJsonSchema: jsonSchemaOf(TOOLS[name].schema) }));
  for (let step = 0; step < MAX_STEPS; step++) {
    const started = Date.now();
    let response;
    try {
      response = await callGemini(model, { systemInstruction: { parts: [{ text: system }] }, contents, tools: [{ functionDeclarations: declarations }] }, 120_000);
    } catch (error) {
      await logAi({ kind: 'agent', provider: 'gemini', model, ok: false, error: error instanceof ApiError ? error.code : error instanceof Error ? error.message : String(error), ms: Date.now() - started });
      throw error;
    }
    await logAi({ kind: 'agent', provider: 'gemini', model, ok: true, ms: Date.now() - started, ...geminiUsage(response) });
    const parts = ((response.candidates?.[0]?.content?.parts ?? []) as GeminiPart[]);
    // Model javobi o'zgartirilmasdan tarixga qo'shiladi (fikrlash imzolari saqlanishi kerak)
    contents.push({ role: 'model', parts });
    const calls = parts.filter((part) => part.functionCall);
    if (!calls.length) return parts.filter((part) => !part.thought).map((part) => part.text ?? '').join('').trim();
    const results: GeminiPart[] = [];
    for (const part of calls) {
      const call = part.functionCall!;
      const output = await runTool(call.name, call.args, ctx);
      const text = resultText(output);
      results.push({ functionResponse: { ...(call.id ? { id: call.id } : {}), name: call.name, response: text.length < 14_000 ? output : { result: text } } });
    }
    contents.push({ role: 'user', parts: results });
  }
  return 'Juda ko‘p qadam bo‘ldi — vazifani qismlarga bo‘lib so‘rang.';
}

async function runClaude(system: string, turns: AgentTurn[], pictures: string[], ctx: Context): Promise<string> {
  const client = new Anthropic({ apiKey: env.anthropic!, timeout: 180_000, maxRetries: 1 });
  const messages: BetaMessageParam[] = turns.map((turn, index) => ({
    role: turn.role,
    content: [
      ...(index === turns.length - 1 ? pictures.map((data): BetaContentBlockParam => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })) : []),
      { type: 'text', text: turnText(turn) },
    ],
  }));
  const tools = TOOL_NAMES.map((name) => ({ name, description: TOOLS[name].description, input_schema: jsonSchemaOf(TOOLS[name].schema) as Anthropic.Beta.BetaTool.InputSchema }));
  for (let step = 0; step < MAX_STEPS; step++) {
    const started = Date.now();
    let response;
    try {
      response = await client.beta.messages.create({
        model: CLAUDE_MODEL, max_tokens: 16000, system, messages, tools,
        // Xavfsizlik filtri rad etsa, shu chaqiruv ichida zaxira modelda qayta bajariladi
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        thinking: { type: 'adaptive' }, output_config: { effort: 'medium' },
      });
    } catch (error) {
      await logAi({ kind: 'agent', provider: 'claude', model: CLAUDE_MODEL, ok: false, error: error instanceof Error ? error.message : String(error), ms: Date.now() - started });
      throw error;
    }
    await logAi({ kind: 'agent', provider: 'claude', model: response.model, ok: true, input: response.usage.input_tokens, output: response.usage.output_tokens, ms: Date.now() - started });
    if (response.stop_reason === 'refusal') throw new ApiError('aiRefused', 422);
    messages.push({ role: 'assistant', content: response.content as BetaContentBlockParam[] });
    const calls = response.content.filter((block) => block.type === 'tool_use');
    if (response.stop_reason !== 'tool_use' || !calls.length)
      return response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('').trim();
    const results: BetaToolResultBlockParam[] = [];
    for (const call of calls) {
      const output = await runTool(call.name, call.input, ctx);
      results.push({ type: 'tool_result', tool_use_id: call.id, content: resultText(output), ...('error' in output ? { is_error: true } : {}) });
    }
    messages.push({ role: 'user', content: results });
  }
  return 'Juda ko‘p qadam bo‘ldi — vazifani qismlarga bo‘lib so‘rang.';
}

/** Admin chatining bitta qadami: tarix + oxirgi xabar → javob va bajarilgan amallar. */
export async function runAgent(history: AgentTurn[], user: AgentUser, admin: boolean): Promise<AgentReply> {
  let providers = await aiProviders();
  if (!providers.length) throw new ApiError('aiOff', 503);
  // Claude krediti yaqinda tugagan bo'lsa, har safar kutib o'tirmasdan oxirga suriladi
  if (providers.length > 1 && providers[0] === 'claude') {
    const last = await db.aiEvent.findFirst({ where: { provider: 'claude' }, orderBy: { createdAt: 'desc' }, select: { ok: true, error: true, createdAt: true } });
    if (last && !last.ok && /credit|balance/i.test(last.error ?? '') && Date.now() - last.createdAt.getTime() < 30 * 60_000) providers = [...providers.slice(1), 'claude'];
  }
  const turns = history.slice(-16);
  while (turns[0]?.role === 'assistant') turns.shift();
  const [system, pictures] = await Promise.all([systemPrompt(user, admin), visuals(turns.at(-1)!)]);
  const ctx: Context = { user, admin, actions: [], images: [], links: [] };
  for (const provider of providers) {
    try {
      const reply = provider === 'claude' ? await runClaude(system, turns, pictures, ctx) : await runGemini(system, turns, pictures, ctx);
      return { reply: reply || 'Bajarildi.', actions: ctx.actions, images: ctx.images, links: ctx.links, provider };
    } catch (error) {
      console.error(`[agent] ${provider} ishlamadi:`, error instanceof Error ? error.message.slice(0, 200) : error);
      // Amal bajarilib bo'lgan bo'lsa, boshqa modelda takrorlanmaydi (ikki marta yaratilmasin)
      if (ctx.actions.some((action) => action.ok)) return { reply: 'Amallar bajarildi, lekin AI yakuniy javobni yoza olmadi.', actions: ctx.actions, images: ctx.images, links: ctx.links, provider };
      if (error instanceof ApiError && error.code === 'aiRefused') throw error;
    }
  }
  throw new ApiError('aiFailed', 502);
}

// ───────────── Biriktirmalar ─────────────

/** Chatga yuklangan rasm yoki video kadri bazaga saqlanadi (fayl omborisiz ham ishlaydi). */
export async function saveUpload(file: Buffer, kind: 'image' | 'frame', userId: string) {
  const size = kind === 'frame' ? 1400 : 2048;
  const output = await sharp(file, { limitInputPixels: 60_000_000 }).rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true }).webp({ quality: kind === 'frame' ? 86 : 92 }).toBuffer({ resolveWithObject: true }).catch(() => null);
  if (!output) throw new ApiError('badFile', 422);
  const row = await db.aiImage.create({
    data: { style: kind === 'frame' ? 'frame' : 'upload', model: 'upload', data: new Uint8Array(output.data), width: output.info.width, height: output.info.height, userId },
    select: { id: true },
  });
  return { id: row.id, url: imageUrl(row.id) };
}
