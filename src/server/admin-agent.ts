import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import type { BetaContentBlockParam, BetaMessageParam, BetaToolResultBlockParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import sharp from 'sharp';
import { z } from 'zod';
import { IMAGE_STYLE_KEYS, MARKETING_KEYS } from '@/lib/ai-center';
import { productSchema, type ProductInput } from '@/lib/admin-product';
import { STATUS, PAYMENT, PAY_STATUS, DELIVERY, PRODUCT_STATUS } from '@/lib/admin-labels';
import { SHAPE_NAMES } from '@/lib/admin-resources';
import { GEM_CODES, METAL_CODES, RING_SHAPES, STONE_SHAPES } from '@/lib/ring-look';
import { ApiError } from '@/lib/api-error';
import { pick, type Localized } from '@/lib/locale';
import { NEXT_STATUS, ORDER_STATUSES, type OrderStatusId } from '@/lib/order';
import { normalizeText } from '@/lib/search-text';
import { refreshSite, saveProduct } from './admin';
import { PERIODS, sendReport, snapshot } from './admin-ai';
import { aiProviders, callGemini, CLAUDE_MODEL, geminiUsage, jsonSchemaOf, logAi, type AiProvider } from './ai';
import { aiStatus, assignImage, generateFreeImage, businessData, customerData, describeProduct, generateImage, imageUrl, inventoryData, marketing, persistImage, productFacts } from './ai-center';
import { audit } from './audit';
import { refreshProduct } from './catalog';
import { db } from './db';
import { env } from './env';
import { esc, loadImage, sendPhotos, upload, type Photo } from './order-notify';
import { regionName } from './order-view';
import { adminChatIds } from './telegram';
import { productLook, ringGlb } from './ring-glb';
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
/** Video admin brauzerida yasaladi (server GPU/ffmpeg talab qilmaydi): 360° kadrlar, rasmlar yoki 3D modeldan. */
export interface AgentVideo {
  key: string;
  mode: 'spin' | 'slides' | 'model';
  sources: string[];
  seconds: number;
  productId: string | null;
  attach: boolean;
  title: string;
}
export interface AgentModel {
  id: string;
  url: string;
  productId: string | null;
  attached: boolean;
  label: string;
}
export interface AgentReply {
  reply: string;
  actions: AgentAction[];
  images: AgentImage[];
  links: AgentLink[];
  videos: AgentVideo[];
  models: AgentModel[];
  provider: AiProvider | null;
}

interface Context {
  user: AgentUser;
  admin: boolean;
  actions: AgentAction[];
  images: AgentImage[];
  links: AgentLink[];
  videos: AgentVideo[];
  models: AgentModel[];
}

const money = (value: number | bigint) => `${String(value).replace(/\B(?=(\d{3})+$)/g, ' ')} so'm`;
const grams = (mg: number) => Math.round(mg) / 1000;
const addLink = (ctx: Context, href: string, label: string) => {
  if (!ctx.links.some((link) => link.href === href)) ctx.links.push({ href, label });
};

/** Admin Telegram chatlariga aynan tanlangan rasm/videolar. */
async function sendMedia({ imageIds = [], videoIds = [], productId, productImages = false, caption = '' }: { imageIds?: string[]; videoIds?: string[]; productId?: string | undefined; productImages?: boolean; caption?: string }) {
  if (!env.telegram) throw new AgentError('Telegram bot ulanmagan (TELEGRAM_BOT_TOKEN yo‘q)');
  const chats = await adminChatIds();
  if (!chats.length) throw new AgentError('Admin Telegram chat ID yozilmagan (Sozlamalar → Telegram)');
  const photos: Photo[] = [];
  const rows = imageIds.length ? await db.aiImage.findMany({ where: { id: { in: imageIds } }, select: { id: true, data: true, style: true } }) : [];
  for (const imageId of imageIds) {
    const row = rows.find((r) => r.id === imageId && !['glb', 'video'].includes(r.style));
    if (!row) continue;
    const data = await sharp(Buffer.from(row.data)).flatten({ background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer().catch(() => null);
    if (data) photos.push({ data, caption: '' });
  }
  if (productId && productImages) {
    const urls = await db.productImage.findMany({ where: { productId }, orderBy: { sortOrder: 'asc' }, select: { url: true }, take: 10 });
    for (const { url } of urls) {
      const data = await loadImage(url);
      if (data) photos.push({ data, caption: '' });
    }
  }
  const videos = videoIds.length ? await db.aiImage.findMany({ where: { id: { in: videoIds }, style: 'video' }, select: { id: true, data: true } }) : [];
  if (!photos.length && !videos.length) throw new AgentError('Yuboriladigan rasm yoki video topilmadi — id larni tekshiring');
  if (photos[0]) photos[0].caption = esc(caption);
  let sent = 0;
  for (const chat of chats) {
    try {
      if (photos.length) await sendPhotos(chat, photos);
      for (const video of videos) {
        const mp4 = Buffer.from(video.data).toString('latin1', 4, 8) === 'ftyp';
        const form = new FormData();
        form.append('chat_id', chat);
        form.append('video', new Blob([new Uint8Array(video.data)], { type: mp4 ? 'video/mp4' : 'video/webm' }), mp4 ? 'video.mp4' : 'video.webm');
        if (!photos.length && caption) form.append('caption', caption);
        await upload('sendVideo', form);
      }
      sent++;
    } catch (error) {
      console.error('[agent] telegram media', error instanceof Error ? error.message : error);
    }
  }
  if (!sent) throw new AgentError('Telegram qabul qilmadi');
  return { ok: true, chats: sent, photos: photos.length, videos: videos.length };
}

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
      const rough = image.model.includes('taxminiy');
      ctx.images.push({ id: image.id, url: image.url, caption: `AI rasm · ${style}${rough ? ' · taxminiy' : ''}` });
      return { ok: true, imageId: image.id, url: image.url, reference: image.reference, model: image.model };
    },
  }),
  make_3d_model: tool({
    label: '3D model (GLB)',
    admin: true,
    description: 'Mahsulot uchun haqiqiy 3D uzuk modeli (GLB) yasaydi — tekin, saytdagi konstruktor geometriyasi bilan. Parametrlar mahsulotdan olinadi (tosh shakli, karat, halqa eni, metall, tosh turi); kerak bo‘lsa ustidan yozing. shape: PLAIN (toshsiz halqa), SOLITAIRE (changakli tosh), HALO (tosh atrofida mayda toshlar), ETERNITY (aylana bo‘ylab toshlar), BEZEL (gardishli). attach=true bo‘lsa mahsulotga 3D ko‘rinish sifatida qo‘yiladi (eskisi almashadi). Faqat uzuklar uchun; naqsh/gravyurani aniq takrorlamaydi — bu haqda ayting.',
    schema: z.object({
      productId: id,
      shape: z.enum(RING_SHAPES).optional(),
      stoneShape: z.enum(STONE_SHAPES).optional(),
      carat: z.number().min(0.1).max(5).optional(),
      gem: z.enum(GEM_CODES).optional(),
      metal: z.enum(METAL_CODES).optional(),
      widthMm: z.number().min(1.4).max(8).optional(),
      pave: z.boolean().optional().describe('Yelkalarda mayda toshlar'),
      milgrain: z.boolean().optional(),
      noStone: z.boolean().optional(),
      attach: z.boolean().default(true),
    }),
    run: async ({ productId, attach, widthMm, ...rest }, ctx) => {
      const product = await db.product.findUnique({ where: { id: productId }, select: { id: true, slug: true, name: true } });
      if (!product) throw new ApiError('notFound', 404);
      const look = await productLook(productId, { ...rest, width: widthMm });
      const data = await ringGlb(look);
      const row = await db.aiImage.create({
        data: { style: 'glb', model: 'ring-model', note: JSON.stringify(look).slice(0, 500), data: new Uint8Array(data), width: 0, height: 0, productId, userId: ctx.user.id },
        select: { id: true },
      });
      const url = imageUrl(row.id);
      if (attach) {
        await db.$transaction(async (tx) => {
          await tx.product3DModel.updateMany({ where: { productId, active: true }, data: { active: false } });
          await tx.product3DModel.create({ data: { productId, url, sizeBytes: data.length } });
          await tx.aiImage.update({ where: { id: row.id }, data: { usedUrl: url } });
          await refreshProduct(productId, tx);
        });
        await audit(ctx.user.id, 'ai.model3d', 'product', productId, { url, bytes: data.length });
        refreshSite();
        addLink(ctx, `/product/${product.slug}`, 'Saytda 3D ko‘rish');
      }
      ctx.models.push({ id: row.id, url, productId, attached: attach, label: pick(product.name, 'uz') || product.slug });
      return { ok: true, modelId: row.id, attached: attach, sizeKb: Math.round(data.length / 1024), look };
    },
  }),
  make_video: tool({
    label: 'Video yasash',
    description: 'Mahsulot videosi (MP4, ~720p) admin brauzerida yasaladi va chatda chiqadi, yuklab olish mumkin. source: model — mahsulotning 3D modeli aylanadi (eng silliq; avval make_3d_model kerak bo‘lishi mumkin), frames — mahsulotning 360° kadrlari, images — rasmlardan slayd-shou (imageIds: chatdagi rasm/AI rasm id lari, yo‘q bo‘lsa mahsulot rasmlari). attach=true bo‘lsa tayyor video mahsulotga qo‘yiladi (faqat admin).',
    schema: z.object({
      productId: id.optional(),
      source: z.enum(['model', 'frames', 'images']),
      imageIds: z.array(id).max(24).optional(),
      seconds: z.number().int().min(4).max(20).default(8),
      attach: z.boolean().default(false),
    }),
    run: async ({ productId, source, imageIds, seconds, attach }, ctx) => {
      if (attach && !ctx.admin) throw new ApiError('forbidden', 403);
      if (attach && !productId) throw new AgentError('Videoni qo‘yish uchun productId kerak');
      const product = productId
        ? await db.product.findUnique({
            where: { id: productId },
            select: { name: true, slug: true, frames: { orderBy: { position: 'asc' }, select: { url: true } }, images: { orderBy: { sortOrder: 'asc' }, select: { url: true }, take: 12 }, models: { where: { active: true }, orderBy: { createdAt: 'desc' }, take: 1, select: { url: true } } },
          })
        : null;
      if (productId && !product) throw new ApiError('notFound', 404);
      let sources: string[] = [];
      if (source === 'model') sources = product?.models.map((m) => m.url) ?? [];
      else if (source === 'frames') sources = product?.frames.map((f) => f.url) ?? [];
      else if (imageIds?.length) {
        const rows = await db.aiImage.findMany({ where: { id: { in: imageIds } }, select: { id: true, style: true } });
        sources = imageIds.filter((imageId) => rows.some((row) => row.id === imageId && !['glb', 'video'].includes(row.style))).map(imageUrl);
      } else sources = product?.images.map((i) => i.url) ?? [];
      if (!sources.length) {
        throw new AgentError(source === 'model' ? 'Mahsulotda 3D model yo‘q — avval make_3d_model chaqiring' : source === 'frames' ? 'Mahsulotda 360° kadrlar yo‘q' : 'Video uchun rasm topilmadi');
      }
      if (source === 'frames' && sources.length < 8) throw new AgentError('360° video uchun kamida 8 kadr kerak');
      const title = product ? pick(product.name, 'uz') || product.slug : 'Video';
      ctx.videos.push({ key: crypto.randomUUID(), mode: source === 'model' ? 'model' : source === 'frames' ? 'spin' : 'slides', sources: sources.slice(0, source === 'frames' ? 144 : 24), seconds, productId: productId ?? null, attach, title });
      return { ok: true, note: 'Video admin brauzerida hozir yasalmoqda va chatda chiqadi (bir necha soniya). Javobda shuni ayting; video id hali yo‘q.', frames: sources.length };
    },
  }),
  add_product_video: tool({
    label: 'Video biriktirish',
    admin: true,
    description: 'Chatda yasalgan videoni (video id) mahsulotga qo‘yadi.',
    schema: z.object({ productId: id, videoId: id }),
    run: async ({ productId, videoId }, ctx) => {
      const slug = await attachVideo(videoId, productId, ctx.user.id);
      addLink(ctx, `/product/${slug}`, 'Saytda ko‘rish');
      return { ok: true };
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
  create_image: tool({
    label: 'Rasm chizish',
    description: 'Istalgan mavzuda yangi rasm chizadi (mahsulotga bog‘liq bo‘lmasa ham): reklama, bayram tabrigi, Instagram/Telegram posti, aksiya foni, do‘kon interyeri va h.k. prompt — INGLIZ tilida batafsil tasvir (sahna, uslub, yorug‘lik, ranglar). Rasm ichiga yozuv qo‘ydirmang (AI harflarni buzadi) — matnni caption ga yozing. sourceImageId — chatdagi rasmni asos qilish uchun (ixtiyoriy). sendToTelegram=true bo‘lsa tayyor rasm darhol admin Telegram chatlariga caption bilan yuboriladi.',
    schema: z.object({
      prompt: z.string().trim().min(10).max(1500),
      aspect: z.enum(['square', 'portrait', 'landscape']).default('square'),
      sourceImageId: id.optional(),
      sendToTelegram: z.boolean().default(false),
      caption: z.string().trim().max(900).default(''),
    }),
    run: async ({ prompt, aspect, sourceImageId, sendToTelegram, caption }, ctx) => {
      let reference: Buffer | null = null;
      if (sourceImageId) {
        const source = await db.aiImage.findUnique({ where: { id: sourceImageId }, select: { data: true, style: true } });
        if (!source || ['glb', 'video'].includes(source.style)) throw new ApiError('notFound', 404);
        reference = await sharp(Buffer.from(source.data)).flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toBuffer();
      }
      const image = await generateFreeImage(prompt, aspect, reference, ctx.user.id);
      ctx.images.push({ id: image.id, url: image.url, caption: 'AI rasm' });
      const telegram = sendToTelegram ? await sendMedia({ imageIds: [image.id], caption }) : null;
      return { ok: true, imageId: image.id, telegram };
    },
  }),
  set_category_image: tool({
    label: 'Katalog rasmi',
    admin: true,
    description: 'Katalog (kategoriya) kartochkasining rasmini almashtiradi — masalan bosh sahifadagi "Erkaklar" va "Ayollar" kartochkalari. category — slug (ayollar, erkaklar, nikoh, unashtiruv, brilliant, juftlik, bilaguzuklar…) yoki nomi; imageId — chatdagi rasm (odatda create_image bilan aspect=portrait chizilgan). Eski rasm o‘rniga darhol saytda chiqadi.',
    schema: z.object({ category: z.string().trim().min(2).max(60), imageId: id }),
    run: async ({ category, imageId }, ctx) => {
      const rows = await db.category.findMany({ select: { id: true, slug: true, name: true, image: true } });
      const key = normalizeText(category);
      const found = rows.find((row) => row.slug === category || row.id === category) ?? rows.find((row) => normalizeText(pick(row.name, 'uz')) === key) ?? rows.find((row) => normalizeText(pick(row.name, 'uz')).includes(key) || row.slug.includes(key));
      if (!found) throw new AgentError(`Kategoriya topilmadi. Bor kategoriyalar: ${rows.map((row) => row.slug).join(', ')}`);
      const image = await db.aiImage.findUnique({ where: { id: imageId }, select: { style: true } });
      if (!image || ['glb', 'video'].includes(image.style)) throw new ApiError('notFound', 404);
      const url = await persistImage(imageId);
      await db.category.update({ where: { id: found.id }, data: { image: url } });
      await audit(ctx.user.id, 'ai.categoryImage', 'category', found.id, { from: found.image, to: url });
      refreshSite();
      addLink(ctx, '/', 'Bosh sahifani ochish');
      return { ok: true, category: found.slug, previous: found.image, image: url };
    },
  }),
  send_telegram_media: tool({
    label: 'Telegramga yuborish',
    description: 'Admin Telegram chatlariga aynan tanlangan rasm/videolarni yuboradi: imageIds — chatdagi rasm id lari (AI yaratgan yoki yuklangan, foydalanuvchi qaysi birini aytsa — hammasini), videoIds — chatda yasalgan videolar, productImages — mahsulotning o‘z rasmlari (productId bilan). caption — qisqa izoh (o‘zbekcha).',
    schema: z.object({
      imageIds: z.array(id).max(20).default([]),
      videoIds: z.array(id).max(5).default([]),
      productId: id.optional(),
      productImages: z.boolean().default(false),
      caption: z.string().trim().max(900).default(''),
    }),
    run: (args) => sendMedia(args),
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
  notFound: 'topilmadi', forbidden: 'ruxsat yo‘q', aiQuota: 'Rasm modeli kvotasi yo‘q: Google AI Studio’da shu kalit loyihasi uchun billing yoqilishi kerak', aiImageKey: 'Cloudflare kaliti rad etildi: tokenga «Workers AI» ruxsati kerak (yangi token yarating)',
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
Always reply in Uzbek (Latin script), short and clear, in a calm professional tone. Use plain text (no backticks or code formatting): short paragraphs, "- " lists, **bold** for key numbers. Money in so'm with spaces (1 250 000 so'm).

Today: ${today()} (Asia/Tashkent). Staff: ${user.name ?? user.email} (${user.role}).${admin ? '' : ' This user is a MANAGER: product/catalog changes are not allowed — say so if asked.'}

How you work:
- Get facts with tools before answering. Never invent numbers, products, orders, prices or specs. When you analyse, show the figures you relied on and say plainly when data is thin. Forecasts are estimates, not guarantees.
- Act directly on clear requests ("buyurtmani qabul qil" = status CONFIRMED; "omborga 5 ta qo'sh" etc.). Find the right record first (list_orders / search_products / get_product); if several match, ask which one.
- Ask for confirmation first (describe exactly what will change and wait for "ha") before: cancelling an order, archiving a product, changing prices, or changing more than 3 records at once. Do it only after the user confirms in a later message.
- Creating a product: you need name, metal, purity, weight and price (and size for rings). Use reference_data for ids. If something required is missing, ask in one short message; do not guess values. Create as DRAFT unless the user asks to publish; publishing (ACTIVE) needs at least one image and a priced variant. Do not invent descriptions — write only from what the user said, or use write_description later.
- Images the user attaches arrive with ids ("rasm id"). Use them for create_product.imageIds, add_product_images, or as sourceImageId for generate_product_image.
- 3D and video (all free, no paid service):
  • make_3d_model builds a real 3D ring model (GLB) from the product's parameters (stone shape, carat, band width, metal, gem) with the site's own ring geometry and can put it on the product as its 3D view. Works for rings only; it is a clean parametric model, so engravings/ornaments and unusual designs are not copied exactly — say so briefly.
  • make_video renders an MP4 in the admin's browser: source "model" spins the product's 3D model (smoothest, best for "360 video"), "frames" plays the product's 360° frames, "images" makes a slideshow from chosen images (e.g. AI images just generated — pass their ids). attach=true puts it on the product.
  • When asked for a 360°/video of a ring and no real video exists: make_3d_model (attach) then make_video source "model". Don't refuse and don't lecture; just do it and mention in one line that it is a 3D model, not a photo.
  • Real 360° from photos: frames extracted from a video the user attached arrive as "kadr id" list — pass them all, in order, to set_360_frames (min 12). Do not put AI-generated images into set_360_frames unless the user explicitly insists — they jitter.
- AI image generation: Gemini if billing allows${status.cloudflare ? ', otherwise the free Cloudflare FLUX.2 klein model (about 80 images/day; the reference is downscaled to 512 px, so fine stones/engravings may be less exact — tell the user to check the result before putting it on the product)' : ''}. If an image tool fails with the Cloudflare-key error, tell the user exactly that (not a vague "technical outage"): the Cloudflare API token needs the "Workers AI" permission — create a new token in Cloudflare and put it in Vercel as CLOUDFLARE_API_TOKEN.${status.imageQuota ? ' The last attempt failed with a quota error: the Google key has no image quota until billing is enabled in Google AI Studio — mention this if it fails again.' : ''} Never present a generated image as a real photo. If the user asks for several images (e.g. "12 ta rasm har taraflama"), make them: call generate_product_image once per image (up to 12 per message), each with a different angle/view in note (front, 3/4 left, side, top, back, detail of stone…). Mention once, briefly, that AI views may differ in small details and are not a true 360°.
- Telegram: send_telegram_report sends the chart + your analysis to admin chats. To send specific pictures/videos ("shu rasmni Telegramga yubor"), use send_telegram_media with exactly the ids the user means (e.g. the AI images you just generated — all of them if several), never a random product photo. For any free-topic picture (not a product shot: greeting, promo, post, banner…) use create_image; with "…chizib Telegramga tashla" set sendToTelegram=true and write the caption in Uzbek. Several pictures → call create_image once per picture. Catalog/category card pictures (e.g. home page \"Erkaklar\"/\"Ayollar\"): create_image with aspect portrait — an elegant editorial photo (hand/person wearing a gold ring, soft light, cream/ivory background, the ring clearly visible, face may be cropped) — then set_category_image${env.telegram ? '' : ' (bot is NOT configured — explain)'}.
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

/** Tekin tarifda har model uchun kunlik limit alohida: biri tugasa, keyingisi sinab ko'riladi. */
const GEMINI_FALLBACKS = ['gemini-3-flash-preview', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

async function runGemini(system: string, turns: AgentTurn[], pictures: string[], ctx: Context, model: string): Promise<string> {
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
  const ctx: Context = { user, admin, actions: [], images: [], links: [], videos: [], models: [] };
  const attempts = providers.flatMap((provider): { provider: AiProvider; model: string }[] =>
    provider === 'claude' ? [{ provider, model: CLAUDE_MODEL }] : [...new Set([env.gemini!.agentModel, ...GEMINI_FALLBACKS])].map((model) => ({ provider, model })),
  );
  let limited = 0;
  for (const { provider, model } of attempts) {
    try {
      const reply = provider === 'claude' ? await runClaude(system, turns, pictures, ctx) : await runGemini(system, turns, pictures, ctx, model);
      return { reply: reply || 'Bajarildi.', actions: ctx.actions, images: ctx.images, links: ctx.links, videos: ctx.videos, models: ctx.models, provider };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[agent] ${model} ishlamadi:`, message.slice(0, 200));
      if (/ 429:.*quota|credit balance/is.test(message)) limited++;
      // Amal bajarilib bo'lgan bo'lsa, boshqa modelda takrorlanmaydi (ikki marta yaratilmasin)
      if (ctx.actions.some((action) => action.ok)) return { reply: 'Amallar bajarildi, lekin AI yakuniy javobni yoza olmadi (bugungi tekin limit tugagan bo‘lishi mumkin).', actions: ctx.actions, images: ctx.images, links: ctx.links, videos: ctx.videos, models: ctx.models, provider };
      if (error instanceof ApiError && error.code === 'aiRefused') throw error;
    }
  }
  // Hamma model limit yoki kredit sababli rad etgan bo'lsa, buni aniq aytamiz
  throw limited === attempts.length ? new ApiError('aiLimit', 429) : new ApiError('aiFailed', 502);
}

// ───────────── Biriktirmalar ─────────────

/** Brauzerda yasalgan video bazaga saqlanadi (mp4 yoki webm, 4 MB gacha). */
export async function saveVideo(file: Buffer, userId: string, productId: string | null) {
  const mp4 = file.toString('latin1', 4, 8) === 'ftyp';
  const webm = file.length > 4 && file.readUInt32BE(0) === 0x1a45dfa3;
  if (!mp4 && !webm) throw new ApiError('badFile', 415);
  const row = await db.aiImage.create({
    data: { style: 'video', model: 'browser', data: new Uint8Array(file), width: 0, height: 0, userId, productId },
    select: { id: true },
  });
  return { id: row.id, url: imageUrl(row.id) };
}

/** Videoni mahsulot galereyasiga (videolar ro'yxati boshiga) qo'yadi. */
export async function attachVideo(videoId: string, productId: string, userId: string) {
  const [video, product] = await Promise.all([
    db.aiImage.findUnique({ where: { id: videoId }, select: { style: true } }),
    db.product.findUnique({ where: { id: productId }, select: { slug: true } }),
  ]);
  if (!video || video.style !== 'video' || !product) throw new ApiError('notFound', 404);
  const url = imageUrl(videoId);
  await db.$transaction(async (tx) => {
    if (!(await tx.productVideo.findFirst({ where: { productId, url } }))) {
      await tx.productVideo.updateMany({ where: { productId }, data: { sortOrder: { increment: 1 } } });
      await tx.productVideo.create({ data: { productId, url, sortOrder: 0 } });
    }
    await tx.aiImage.update({ where: { id: videoId }, data: { productId, usedUrl: url } });
    await refreshProduct(productId, tx);
  });
  await audit(userId, 'ai.video', 'product', productId, { url });
  refreshSite();
  return product.slug;
}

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
