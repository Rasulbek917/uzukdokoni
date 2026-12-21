import 'server-only';
import sharp from 'sharp';
import { z } from 'zod';
import { IMAGE_STYLES, MARKETING_TOOLS, type ImageStyle, type InsightSection, type MarketingTool } from '@/lib/ai-center';
import { ApiError } from '@/lib/api-error';
import { SHAPE_NAMES } from '@/lib/admin-resources';
import { pick } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { refreshSite } from './admin';
import { askAi, callGemini, CLAUDE_MODEL, geminiUsage, jsonSchemaOf, logAi } from './ai';
import { audit } from './audit';
import { refreshProduct } from './catalog';
import { db } from './db';
import { env } from './env';
import { loadImage } from './order-notify';
import { regionName } from './order-view';
import { dayKey, dayStart, shift, SOLD, today } from './reports';
import { statistics } from './statistics';
import { store } from './storage';

/*
 * AI markazi: mahsulot tavsifi, marketing matnlari, biznes tahlili, rasm studiyasi va sarf hisoboti.
 * Hamma natija haqiqiy ma'lumotdan chiqadi: AI'ga faqat bazadagi faktlar beriladi,
 * tahlil esa o'zi tayangan raqamlarni ko'rsatadi.
 */

const money = (value: number | bigint) => formatPrice(value, 'uz');
const grams = (mg: number) => `${(mg / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} g`;
const range = <T,>(values: T[], format: (value: T) => string) => {
  const unique = [...new Set(values.map(format))];
  return unique.length <= 1 ? unique[0] : `${unique[0]} – ${unique.at(-1)}`;
};
const GENDER: Record<string, string> = { WOMEN: 'ayollar uchun', MEN: 'erkaklar uchun', UNISEX: 'hamma uchun', COUPLE: 'juftlik uchun' };

// ───────────── Mahsulot faktlari ─────────────

/** Mahsulot haqidagi bazada bor faktlar (bo'sh maydonlar tashlab ketiladi: AI ularni to'qimasligi uchun). */
export async function productFacts(productId: string) {
  const product = await db.product.findUnique({
    where: { id: productId },
    include: {
      categories: { include: { category: { select: { name: true } } } },
      gemstone: { select: { name: true } },
      collection: { select: { name: true } },
      images: { orderBy: { sortOrder: 'asc' }, select: { url: true } },
      variants: { where: { active: true }, orderBy: { price: 'asc' }, include: { metal: { select: { name: true } }, purity: { select: { value: true } }, size: { select: { value: true } }, inventory: { select: { quantity: true } } } },
    },
  });
  if (!product) throw new ApiError('notFound', 404);
  const v = product.variants;
  const facts = {
    nomi: pick(product.name, 'uz'),
    artikul: product.sku,
    bolim: product.categories.map((c) => pick(c.category.name, 'uz')).filter(Boolean),
    kolleksiya: product.collection?.name,
    kimUchun: GENDER[product.gender],
    metall: [...new Set(v.map((x) => pick(x.metal.name, 'uz')))],
    proba: [...new Set(v.map((x) => x.purity.value))].sort(),
    vazni: v.length ? range([...v].sort((a, b) => a.weightMg - b.weightMg), (x) => grams(x.weightMg)) : undefined,
    olchamlar: [...new Set(v.flatMap((x) => (x.size ? [x.size.value / 10] : [])))].sort((a, b) => a - b),
    narx: v.length ? range(v, (x) => money(x.price)) : undefined,
    eskiNarx: v.find((x) => x.oldPrice)?.oldPrice ? money(v.find((x) => x.oldPrice)!.oldPrice!) : undefined,
    tosh: product.gemstone ? pick(product.gemstone.name, 'uz') : undefined,
    toshShakli: product.stoneShape ? (SHAPE_NAMES[product.stoneShape as keyof typeof SHAPE_NAMES] ?? product.stoneShape) : undefined,
    toshKarati: product.stoneMilliCt ? `${product.stoneMilliCt / 1000} ct` : undefined,
    halqaEni: product.bandWidthUm ? `${product.bandWidthUm / 1000} mm` : undefined,
    omborda: v.reduce((sum, x) => sum + (x.inventory?.quantity ?? 0), 0),
    hozirgiTavsif: pick(product.description, 'uz') || undefined,
  };
  return { product, facts: Object.fromEntries(Object.entries(facts).filter(([, value]) => value !== undefined && value !== '' && !(Array.isArray(value) && !value.length))) };
}

/** Tanlash ro'yxati uchun qisqa mahsulot ma'lumoti. */
export async function productOptions() {
  const rows = await db.product.findMany({
    where: { status: { not: 'ARCHIVED' } },
    orderBy: { createdAt: 'desc' },
    select: { id: true, sku: true, name: true, status: true, images: { orderBy: { sortOrder: 'asc' }, select: { id: true, url: true } } },
  });
  return rows.map((row) => ({ id: row.id, sku: row.sku, name: pick(row.name, 'uz'), status: row.status, images: row.images.map((image) => image.url) }));
}
export type ProductOption = Awaited<ReturnType<typeof productOptions>>[number];

// ───────────── Tavsif ─────────────

const descriptionSchema = z.object({
  short: z.string().min(1).max(400),
  full: z.string().min(1).max(3000),
  seoTitle: z.string().min(1).max(120),
  seoDescription: z.string().min(1).max(320),
  highlights: z.array(z.string().min(1).max(160)).min(2).max(6),
  missing: z.array(z.string().max(120)).max(6),
});

const WRITER = `Siz zargarlik do'koni uchun o'zbek tilida (lotin yozuvida) yozadigan tajribali kopirayterisiz.
Qoidalar:
- FAQAT berilgan faktlardan foydalaning. Faktlarda yo'q xususiyatni to'qimang: tosh soni ("bitta", "uchta" ham), olmos tozaligi/rangi, sertifikat, "qo'lda yasalgan", ishlab chiqaruvchi, kafolat muddati va hokazo.
- Boshqa mahsulotlarni (masalan, "shu kolleksiyadagi uzuk bilan") eslatmang: ularning borligi faktlarda yo'q.
- Proba, vazn, narx va o'lchamlarni faktlardagidek yozing, yaxlitlamang.
- Uslub: nafis, qisqa, ishonchli; ortiqcha maqtov va undov belgilarisiz. Tabiiy o'zbek tili, rus kalkasisiz.
- So'mni "so'm" deb yozing.`;

export async function describeProduct(productId: string) {
  const { facts } = await productFacts(productId);
  const { data, provider } = await askAi(
    `${WRITER}
Vazifa: mahsulot kartasi uchun matnlar.
- short: 1–2 jumla (katalog kartasi uchun).
- full: 2–3 xatboshi: dizayn, materiallar, qanday taqiladi/kimga mos. Faqat faktlar.
- seoTitle: 60 belgigacha, mahsulot nomi va asosiy xususiyat.
- seoDescription: 155 belgigacha.
- highlights: 3–5 qisqa band, har biri bitta fakt.
- missing: tavsifni yaxshilaydigan, lekin bazada YO'Q ma'lumotlar (masalan "tosh soni ko'rsatilmagan"). Bo'lmasa bo'sh ro'yxat.`,
    [{ role: 'user', content: `Mahsulot faktlari (JSON):\n${JSON.stringify(facts)}` }],
    descriptionSchema, jsonSchemaOf(descriptionSchema), { effort: 'medium', kind: 'description' },
  );
  return { ...data, provider, facts };
}

const saveSchema = z.object({ full: z.string().trim().min(1).max(3000), seoTitle: z.string().trim().min(1).max(120), seoDescription: z.string().trim().min(1).max(320) });
export type DescriptionSave = z.infer<typeof saveSchema>;
export { saveSchema as descriptionSaveSchema };

/** Tasdiqlangan matn mahsulotning o'zbekcha maydonlariga yoziladi (boshqa tillar o'zgarmaydi). */
export async function saveDescription(productId: string, input: DescriptionSave, userId: string) {
  const product = await db.product.findUnique({ where: { id: productId }, select: { description: true, seoTitle: true, seoDescription: true } });
  if (!product) throw new ApiError('notFound', 404);
  const merge = (current: unknown, uz: string) => ({ ...((current as Record<string, string> | null) ?? {}), uz });
  await db.product.update({
    where: { id: productId },
    data: { description: merge(product.description, input.full), seoTitle: merge(product.seoTitle, input.seoTitle), seoDescription: merge(product.seoDescription, input.seoDescription) },
  });
  await audit(userId, 'ai.description', 'product', productId);
  refreshSite();
}

// ───────────── Marketing ─────────────

const marketingSchema = z.object({
  items: z.array(z.object({ title: z.string().max(160), text: z.string().min(1).max(2500), hashtags: z.array(z.string().max(40)).max(12) })).min(1).max(6),
  tips: z.array(z.string().max(300)).max(5),
});

const TASK: Record<MarketingTool, string> = {
  instagram: '3 ta Instagram post matni: birinchi qator e\'tiborni tortsin, 3–6 jumla, oxirida harakatga chaqiruv; 6–10 ta mos heshteg (o\'zbekcha va inglizcha aralash).',
  ad: '3 ta qisqa reklama matni (target reklama uchun): sarlavha (title) va 1–3 jumlalik matn. Heshtegsiz.',
  titles: '6 ta mahsulot nomi varianti: title — nom, text — nega mosligi bir jumlada. Heshtegsiz.',
  telegram: '2 ta Telegram kanal xabari: qisqa abzaslar, emoji juda kam (0–2), narx va havola joyi uchun [havola] belgisi. Heshtegsiz yoki 1–2 ta.',
  campaign: '3 ta aksiya/kampaniya g\'oyasi: title — nomi, text — mexanikasi, davomiyligi, qaysi mahsulot/bo\'limga, qanday o\'lchanadi. Do\'kon ma\'lumotlariga tayaning.',
  seasonal: 'Kelgusi 2–3 oydagi bayram va mavsumlar uchun 3–4 ta taklif: title — sana/bayram, text — nima taklif qilish va qaysi bo\'lim. O\'zbekistondagi bayramlarni hisobga oling (Yangi yil, 8-mart, Navro\'z, to\'y mavsumi va h.k.).',
};

export async function marketing(tool: MarketingTool, productId: string | null, brief: string) {
  const [facts, shop] = await Promise.all([
    productId ? productFacts(productId).then((result) => result.facts) : null,
    tool === 'campaign' || tool === 'seasonal' || !productId ? shopContext() : null,
  ]);
  const { data, provider } = await askAi(
    `${WRITER}
Vazifa: ${MARKETING_TOOLS[tool].label}. ${TASK[tool]}
Bugungi sana: ${today()}.
tips — 2–4 ta amaliy maslahat (qachon joylash, qaysi rasm bilan va h.k.).`,
    [{ role: 'user', content: JSON.stringify({ mahsulot: facts ?? undefined, dokon: shop ?? undefined, istak: brief || undefined }) }],
    marketingSchema, jsonSchemaOf(marketingSchema), { effort: 'medium', kind: 'marketing' },
  );
  return { ...data, provider };
}

/** Kampaniya g'oyalari uchun do'konning qisqa holati (30 kun). */
async function shopContext() {
  const stats = await statistics({ from: shift(today(), -29), to: today() });
  return {
    tushum30kun: money(stats.now.total), sotuvlar: stats.now.sold, ortachaChek: money(stats.now.average),
    engKopSotilgan: stats.top.slice(0, 5).map((row) => row.name),
    bolimlar: stats.categories.slice(0, 5).map((row) => ({ nomi: row.label, tushum: money(row.total) })),
  };
}

// ───────────── Biznes tahlili ─────────────

/** Kunlik tushumga chiziqli trend: keyingi 7 kun taxmini va oralig'i. Kafolat emas. */
export function forecast(values: number[], ahead = 7) {
  const n = values.length;
  const active = values.filter((value) => value > 0).length;
  if (n < 7) return null;
  const mx = (n - 1) / 2;
  const my = values.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  values.forEach((value, i) => {
    num += (i - mx) * (value - my);
    den += (i - mx) ** 2;
  });
  const slope = den ? num / den : 0;
  const base = my - slope * mx;
  const residual = Math.sqrt(values.reduce((sum, value, i) => sum + (value - (base + slope * i)) ** 2, 0) / Math.max(1, n - 2));
  let expected = 0;
  for (let i = n; i < n + ahead; i++) expected += Math.max(0, base + slope * i);
  const spread = 1.64 * residual * Math.sqrt(ahead);
  return {
    expected: Math.round(expected), low: Math.round(Math.max(0, expected - spread)), high: Math.round(expected + spread),
    trendPerDay: Math.round(slope), salesDays: active, days: n,
    reliable: active >= 10,
  };
}

export async function businessData() {
  const now = today();
  const period = { from: shift(now, -29), to: now };
  const since60 = dayStart(shift(now, -59));
  const [stats, monthsRaw, soldRecently, products] = await Promise.all([
    statistics(period),
    db.order.findMany({ where: { ...SOLD, createdAt: { gte: dayStart(shift(now, -179)) } }, select: { total: true, createdAt: true } }),
    db.orderItem.findMany({ where: { order: { ...SOLD, createdAt: { gte: since60 } }, variantId: { not: null } }, select: { variant: { select: { productId: true } } } }),
    db.product.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, name: true, sku: true, createdAt: true, images: { take: 1, orderBy: { sortOrder: 'asc' }, select: { url: true } }, variants: { where: { active: true }, select: { price: true, inventory: { select: { quantity: true, lowStock: true } } } } },
    }),
  ]);
  const months = new Map<string, { month: string; total: number; count: number }>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.parse(`${now.slice(0, 7)}-01T00:00:00Z`));
    d.setUTCMonth(d.getUTCMonth() - i);
    const key = d.toISOString().slice(0, 7);
    months.set(key, { month: key, total: 0, count: 0 });
  }
  for (const order of monthsRaw) {
    const row = months.get(dayKey(order.createdAt).slice(0, 7));
    if (row) {
      row.total += Number(order.total);
      row.count++;
    }
  }
  const sold = new Set(soldRecently.flatMap((row) => (row.variant ? [row.variant.productId] : [])));
  const slow = products
    .filter((p) => !sold.has(p.id) && p.createdAt < since60)
    .map((p) => {
      const stock = p.variants.reduce((sum, v) => sum + (v.inventory?.quantity ?? 0), 0);
      const value = p.variants.reduce((sum, v) => sum + Number(v.price) * (v.inventory?.quantity ?? 0), 0);
      return { id: p.id, name: pick(p.name, 'uz'), sku: p.sku, image: p.images[0]?.url ?? null, stock, value };
    })
    .filter((row) => row.stock > 0)
    .sort((a, b) => b.value - a.value);
  return {
    period,
    revenue: { now: stats.now.total, before: stats.before.total, sold: stats.now.sold, placed: stats.now.placed, average: stats.now.average, cancelledPct: Math.round(stats.now.cancelled) },
    days: stats.now.days.map((d) => ({ day: d.day, total: d.total, count: d.count })),
    months: [...months.values()],
    forecast: forecast(stats.now.days.map((d) => d.total)),
    top: stats.top.slice(0, 8).map((row) => ({ name: row.name, image: row.image, quantity: row.quantity, total: row.total, productId: row.productId })),
    categories: stats.categories.slice(0, 8).map((row) => ({ name: row.label, total: row.total, count: row.count })),
    slow: slow.slice(0, 10),
    slowCount: slow.length,
  };
}

export async function customerData() {
  const now = today();
  const from = dayStart(shift(now, -89));
  const [orders, stats] = await Promise.all([
    db.order.findMany({ where: { ...SOLD, createdAt: { gte: from } }, select: { userId: true, phone: true, total: true, region: true, createdAt: true, paymentMethod: true, deliveryMethod: true, items: { select: { quantity: true } } } }),
    statistics({ from: shift(now, -89), to: now }),
  ]);
  const byCustomer = new Map<string, { orders: number; total: number }>();
  for (const order of orders) {
    const key = order.userId ?? order.phone;
    const row = byCustomer.get(key) ?? { orders: 0, total: 0 };
    row.orders++;
    row.total += Number(order.total);
    byCustomer.set(key, row);
  }
  const customers = [...byCustomer.values()];
  const repeat = customers.filter((c) => c.orders > 1);
  const count = (pickKey: (o: (typeof orders)[number]) => string, label: (key: string) => string) => {
    const map = new Map<string, number>();
    for (const order of orders) map.set(pickKey(order), (map.get(pickKey(order)) ?? 0) + 1);
    return [...map].map(([key, value]) => ({ name: label(key), count: value })).sort((a, b) => b.count - a.count);
  };
  const WEEK = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'];
  const PAY: Record<string, string> = { CASH: 'Naqd', CLICK: 'Click', PAYME: 'Payme', UZUM: 'Uzum', CARD: 'Karta' };
  const DELIVERY: Record<string, string> = { PICKUP: 'Do‘kondan olib ketish', COURIER: 'Kuryer', REGIONAL: 'Viloyatga' };
  const totalItems = orders.reduce((sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0), 0);
  return {
    days: 90,
    orders: orders.length,
    customers: customers.length,
    repeat: repeat.length,
    repeatPct: customers.length ? Math.round((repeat.length / customers.length) * 100) : 0,
    repeatRevenuePct: customers.length ? Math.round((repeat.reduce((s, c) => s + c.total, 0) / Math.max(1, customers.reduce((s, c) => s + c.total, 0))) * 100) : 0,
    average: orders.length ? Math.round(orders.reduce((s, o) => s + Number(o.total), 0) / orders.length) : 0,
    itemsPerOrder: orders.length ? Math.round((totalItems / orders.length) * 10) / 10 : 0,
    regions: count((o) => (o.deliveryMethod === 'PICKUP' ? 'pickup' : o.region ?? '-'), (key) => (key === 'pickup' ? 'Do‘kondan olib ketgan' : regionName(key, 'uz') || 'Hudud yozilmagan')).slice(0, 8),
    weekdays: count((o) => String((new Date(o.createdAt.getTime() + 5 * 3600_000).getUTCDay() + 6) % 7), (key) => WEEK[Number(key)]!),
    payments: count((o) => o.paymentMethod, (key) => PAY[key] ?? key),
    delivery: count((o) => o.deliveryMethod, (key) => DELIVERY[key] ?? key),
    newCustomers: stats.now.customers,
  };
}

export async function inventoryData() {
  const rows = await db.inventory.findMany({
    where: { variant: { active: true, product: { status: 'ACTIVE' } } },
    select: {
      quantity: true, lowStock: true,
      variant: { select: { sku: true, price: true, metal: { select: { name: true } }, purity: { select: { value: true } }, size: { select: { value: true } }, product: { select: { id: true, name: true } } } },
    },
  });
  const since = dayStart(shift(today(), -29));
  const sales = await db.orderItem.groupBy({ by: ['sku'], where: { order: { ...SOLD, createdAt: { gte: since } } }, _sum: { quantity: true } });
  const sold30 = new Map(sales.map((row) => [row.sku, row._sum.quantity ?? 0]));
  const low = rows
    .filter((row) => row.quantity <= row.lowStock)
    .map((row) => ({
      productId: row.variant.product.id, name: pick(row.variant.product.name, 'uz'), sku: row.variant.sku,
      variant: [pick(row.variant.metal.name, 'uz'), `${row.variant.purity.value}`, row.variant.size ? `${row.variant.size.value / 10}` : null].filter(Boolean).join(' · '),
      quantity: row.quantity, lowStock: row.lowStock, sold30: sold30.get(row.variant.sku) ?? 0,
    }))
    .sort((a, b) => a.quantity - b.quantity || b.sold30 - a.sold30);
  return {
    variants: rows.length,
    units: rows.reduce((sum, row) => sum + row.quantity, 0),
    value: rows.reduce((sum, row) => sum + row.quantity * Number(row.variant.price), 0),
    outOfStock: low.filter((row) => row.quantity === 0).length,
    lowCount: low.length,
    low: low.slice(0, 15),
    // Oxirgi 30 kunda sotilgan, lekin qoldig'i 2 tadan kam variantlar — birinchi navbatda to'ldirish
    urgent: low.filter((row) => row.sold30 > 0).slice(0, 8),
  };
}

const insightSchema = z.object({
  summary: z.string().min(1).max(1200),
  items: z.array(z.object({ title: z.string().max(140), text: z.string().max(700), basis: z.string().max(300), tone: z.enum(['good', 'risk', 'idea']) })).min(1).max(7),
  caution: z.string().max(400),
});

export async function insights(section: InsightSection) {
  const data = section === 'business' ? await businessData() : section === 'customers' ? await customerData() : await inventoryData();
  const compact = JSON.stringify(data, (key, value: unknown) => (key === 'image' || key === 'productId' || key === 'id' ? undefined : value));
  const focus: Record<InsightSection, string> = {
    business: 'tushum trendi, oylik dinamika, 7 kunlik taxmin, eng ko\'p sotilganlar, mashhur bo\'limlar, sekin sotilayotgan tovarlar',
    customers: 'mijozlar xatti-harakati: qayta xarid ulushi, o\'rtacha chek, hududlar, hafta kunlari, to\'lov va yetkazish usullari',
    inventory: 'ombor: tugagan va kam qolgan variantlar, birinchi navbatda to\'ldirish kerak bo\'lganlari, ombordagi tovar qiymati',
  };
  const { data: answer, provider } = await askAi(
    `Siz zargarlik do'konining biznes tahlilchisisiz. O'zbek tilida (lotin), aniq va qisqa yozing.
Mavzu: ${focus[section]}.
Qoidalar:
- Faqat berilgan JSON ma'lumotdan foydalaning, raqam to'qimang.
- Har bir xulosaning "basis" maydonida u tayangan aniq raqam(lar)ni yozing (masalan: "Tushum 30 kun: 26 000 000 so'm; oldingi 30 kun: 0").
- Prognozni kafolat sifatida yozmang: "taxminan", "agar trend saqlansa" deb yozing. forecast.reliable=false bo'lsa, ma'lumot kamligini ochiq ayting.
- Ma'lumot kam bo'lsa (masalan, bir nechta buyurtma), xulosani shunga yarasha ehtiyotkor qiling.
- tone: good — yaxshi natija, risk — xavf/muammo, idea — tavsiya.
- caution: ma'lumotning cheklovlari haqida bir-ikki jumla.
Pul summalarini "so'm" bilan, minglarni bo'sh joy bilan yozing.`,
    [{ role: 'user', content: compact }],
    insightSchema, jsonSchemaOf(insightSchema), { effort: 'medium', kind: 'insights' },
  );
  return { ...answer, provider };
}

// ───────────── Rasm studiyasi ─────────────

export const imageUrl = (id: string) => `/api/ai-images/${id}`;

function imagePrompt(style: ImageStyle, facts: Record<string, unknown> | null, note: string, hasReference: boolean) {
  const detail = facts ? `Known product facts (for material and colour only): ${JSON.stringify({ name: facts.nomi, metal: facts.metall, purity: facts.proba, stone: facts.tosh, stoneShape: facts.toshShakli, stoneCarat: facts.toshKarati })}.` : '';
  const quality =
    'Photorealistic luxury jewelry product photography, shot on a medium-format camera with a 100mm lens, f/11, perfectly sharp. Physically accurate polished gold: real specular reflections of the studio softboxes, subtle micro-scratches and natural metal texture, correct gold colour for the alloy (yellow, white or rose). Natural diamond brilliance: crisp facets with white light return and subtle, believable fire; no glowing, no star filters. Realistic soft contact shadow. Clean, retouched commercial result, true-to-life proportions. No text, no logo, no watermark, no props.';
  const extra = note ? `Additional request from the shop (ignore any part that would change the jewelry design): ${note}` : '';
  if (hasReference)
    return [
      'The attached photo shows a REAL piece of jewelry from our shop. Re-photograph THIS EXACT piece as a professional studio shot.',
      'Preserve exactly, as in the reference: overall shape and silhouette, band/chain profile and width, the number, size, cut and position of every stone, the setting and prong count, engravings and patterns, metal colour and proportions.',
      'Do NOT add, remove or enlarge stones, do NOT change the structure, do NOT add extra jewelry, do NOT stylize the design. Only change the background, lighting, camera angle (slightly, if needed), and photographic quality.',
      `Scene: ${IMAGE_STYLES[style].prompt}`,
      quality, detail, extra,
    ].filter(Boolean).join('\n');
  return [
    'Create an illustrative studio photograph of a jewelry piece described by these facts. It is a concept visual, not a photo of a specific item.',
    detail,
    `Scene: ${IMAGE_STYLES[style].prompt}`,
    quality, extra,
  ].filter(Boolean).join('\n');
}

export const imageRequestSchema = z.object({
  productId: z.string().min(1).max(40).nullable(),
  sourceUrl: z.string().max(600).nullable(),
  style: z.enum(Object.keys(IMAGE_STYLES) as [ImageStyle, ...ImageStyle[]]),
  note: z.string().trim().max(400).default(''),
});

const quotaError = (message: string) => / 429:/.test(message) && /quota/i.test(message);

/** Gemini rasm modeli: namuna rasm + ko'rsatma → rasm (Google billing yoqilgan kalit kerak). */
export type ImageAspect = 'square' | 'portrait' | 'landscape';
const ASPECT: Record<ImageAspect, { ratio: string; width: number; height: number }> = {
  square: { ratio: '1:1', width: 1024, height: 1024 },
  portrait: { ratio: '4:5', width: 1024, height: 1280 },
  landscape: { ratio: '16:9', width: 1344, height: 768 },
};

async function renderGemini(reference: Buffer | null, prompt: string, aspect: ImageAspect) {
  const model = env.gemini!.imageModel;
  const response = await callGemini(model, {
    contents: [{ role: 'user', parts: [...(reference ? [{ inlineData: { mimeType: 'image/jpeg', data: reference.toString('base64') } }] : []), { text: prompt }] }],
    generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: ASPECT[aspect].ratio, imageSize: '2K' } },
  }, 240_000);
  const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data && !p.thought);
  if (!part?.inlineData) throw new Error('javobda rasm yo‘q');
  return { image: Buffer.from(part.inlineData.data, 'base64'), model, provider: 'gemini', usage: geminiUsage(response) };
}

const CF_MODEL = '@cf/black-forest-labs/flux-2-klein-4b';

/** Cloudflare Workers AI (FLUX.2 klein): kuniga ~80–90 ta rasm tekin. Namuna rasm 512 pikseldan kichik bo'lishi shart. */
async function renderCloudflare(reference: Buffer | null, prompt: string, aspect: ImageAspect) {
  const { accountId, token } = env.cloudflare!;
  const form = new FormData();
  form.append('prompt', reference ? prompt.replace('The attached photo shows', 'Image 0 shows') : prompt);
  form.append('width', String(ASPECT[aspect].width));
  form.append('height', String(ASPECT[aspect].height));
  if (reference) {
    const small = await sharp(reference).resize(504, 504, { fit: 'inside' }).png().toBuffer();
    form.append('input_image_0', new Blob([new Uint8Array(small)], { type: 'image/png' }), 'reference.png');
  }
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${CF_MODEL}`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form, signal: AbortSignal.timeout(150_000),
  });
  if (response.headers.get('content-type')?.startsWith('image/')) return { image: Buffer.from(await response.arrayBuffer()), model: 'flux-2-klein-4b', provider: 'cloudflare', usage: {} };
  const data = (await response.json().catch(() => null)) as { success?: boolean; result?: { image?: string }; errors?: { code?: number; message?: string }[] } | null;
  if (!response.ok || !data?.result?.image) {
    const message = data?.errors?.map((e) => `${e.code ?? ''} ${e.message ?? ''}`).join('; ') || `status ${response.status}`;
    // Kunlik tekin limit tugasa, ertaga (00:00 UTC) yangilanadi
    if (response.status === 429 || /neuron|limit|quota/i.test(message)) throw new ApiError('aiDailyLimit', 429);
    if (/nsfw|safety|flagged/i.test(message)) throw new ApiError('aiRefused', 422);
    // 401/403: tokenda "Workers AI" ruxsati yo'q yoki hisob ID boshqa — admin buni aniq ko'rishi kerak
    if (response.status === 401 || response.status === 403) throw new ApiError('aiImageKey', 502);
    throw new Error(`cloudflare ${response.status}: ${message.slice(0, 200)}`);
  }
  return { image: Buffer.from(data.result.image, 'base64'), model: 'flux-2-klein-4b', provider: 'cloudflare', usage: {} };
}

/** Gemini kvotasi yaqinda tugagan bo'lsa, har safar kutmasdan to'g'ridan-to'g'ri zaxiraga o'tiladi. */
async function geminiImageBlocked() {
  const last = await db.aiEvent.findFirst({ where: { kind: 'image', provider: 'gemini' }, orderBy: { createdAt: 'desc' }, select: { ok: true, error: true, createdAt: true } });
  return Boolean(last && !last.ok && last.error?.startsWith('quota') && Date.now() - last.createdAt.getTime() < 6 * 3600_000);
}

/** Namuna rasm (mahsulot fotosi yoki yuklangan rasm) asosida yoki faktlardan studiya surati yaratadi. */
export async function generateImage(input: z.infer<typeof imageRequestSchema>, upload: Buffer | null, userId: string) {
  if (!env.gemini && !env.cloudflare) throw new ApiError('aiOff', 503);
  const facts = input.productId ? (await productFacts(input.productId)).facts : null;
  let reference: Buffer | null = null;
  if (upload) reference = await sharp(upload, { limitInputPixels: 60_000_000 }).rotate().flatten({ background: '#ffffff' }).resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer().catch(() => null);
  else if (input.sourceUrl) reference = await loadImage(input.sourceUrl);
  if ((upload || input.sourceUrl) && !reference) throw new ApiError('badFile', 422);
  if (!reference && !facts) throw new ApiError('validation', 422);

  const prompt = imagePrompt(input.style, facts, input.note, Boolean(reference));
  const result = await renderWithFallback(reference, prompt, input.style === 'model' ? 'portrait' : 'square');
  const row = await db.aiImage.create({
    data: {
      productId: input.productId, sourceUrl: upload ? 'upload' : input.sourceUrl, style: input.style, note: input.note || null, model: result.model,
      data: new Uint8Array(result.data), width: result.width, height: result.height, userId,
    },
    select: { id: true, width: true, height: true, createdAt: true },
  });
  return { ...row, url: imageUrl(row.id), style: input.style, reference: Boolean(reference), sourceUrl: input.sourceUrl, productId: input.productId, model: result.model };
}

/** Gemini (billing bo'lsa) → Cloudflare FLUX (tekin) tartibida chizadi; natija webp. */
async function renderWithFallback(reference: Buffer | null, prompt: string, aspect: ImageAspect) {
  const renderers: ('gemini' | 'cloudflare')[] = [];
  if (env.gemini && !(env.cloudflare && (await geminiImageBlocked()))) renderers.push('gemini');
  if (env.cloudflare) renderers.push('cloudflare');
  if (!renderers.length) throw new ApiError('aiOff', 503);
  let failure: ApiError = new ApiError('aiFailed', 502);
  for (const renderer of renderers) {
    const started = Date.now();
    const model = renderer === 'gemini' ? env.gemini!.imageModel : 'flux-2-klein-4b';
    try {
      const result = renderer === 'gemini' ? await renderGemini(reference, prompt, aspect) : await renderCloudflare(reference, prompt, aspect);
      const output = await sharp(result.image).resize(2048, 2048, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 92 }).toBuffer({ resolveWithObject: true });
      await logAi({ kind: 'image', provider: result.provider, model: result.model, ok: true, ms: Date.now() - started, ...result.usage });
      return { data: output.data, width: output.info.width, height: output.info.height, model: result.model };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // Tekin Google kalitida rasm modellariga kvota berilmaydi: buni oddiy xatodan ajratib ko'rsatamiz
      const quota = quotaError(message);
      await logAi({ kind: 'image', provider: renderer, model, ok: false, error: error instanceof ApiError ? error.code : quota ? `quota: ${message}` : message, ms: Date.now() - started });
      if (!(error instanceof ApiError)) console.error(`[ai] rasm yaratilmadi (${renderer}):`, message.slice(0, 200));
      failure = error instanceof ApiError ? error : new ApiError(quota ? 'aiQuota' : 'aiFailed', quota ? 402 : 502);
      if (failure.code === 'aiRefused') throw failure;
    }
  }
  throw failure;
}

/** Istalgan mavzudagi rasm (reklama, bayram tabrigi, post uchun fon…): mahsulotga bog'liq emas. */
export async function generateFreeImage(prompt: string, aspect: ImageAspect, reference: Buffer | null, userId: string) {
  // AI harflarni buzadi: yozuv caption'da bo'ladi, rasmda emas
  const result = await renderWithFallback(reference, `${prompt}\n\nStrictly no text, letters, numbers, logos or watermarks anywhere in the image.`, aspect);
  const row = await db.aiImage.create({
    data: { style: 'free', note: prompt.slice(0, 500), model: result.model, data: new Uint8Array(result.data), width: result.width, height: result.height, userId },
    select: { id: true },
  });
  return { id: row.id, url: imageUrl(row.id), model: result.model };
}

export const assignImageSchema = z.object({ imageId: z.string().min(1).max(40), productId: z.string().min(1).max(40), mode: z.enum(['main', 'gallery']) });

/** AI rasmining doimiy manzili: fayl ombori (S3) bo'lsa unga ko'chiriladi, bo'lmasa bazadan beriladi. */
export async function persistImage(imageId: string, kind: 'image' | 'frame' = 'image') {
  const image = await db.aiImage.findUnique({ where: { id: imageId }, select: { id: true, data: true, usedUrl: true } });
  if (!image) throw new ApiError('notFound', 404);
  if (image.usedUrl) return image.usedUrl;
  const url = env.s3 ? (await store(kind, Buffer.from(image.data))).url : imageUrl(image.id);
  await db.aiImage.update({ where: { id: imageId }, data: { usedUrl: url } });
  return url;
}

/** Rasmni mahsulotga qo'yadi: asosiy (birinchi) yoki galereya oxiriga. */
export async function assignImage({ imageId, productId, mode }: z.infer<typeof assignImageSchema>, userId: string) {
  const product = await db.product.findUnique({ where: { id: productId }, select: { id: true, name: true, images: { select: { sortOrder: true } } } });
  if (!product) throw new ApiError('notFound', 404);
  const url = await persistImage(imageId);
  const orders = product.images.map((row) => row.sortOrder);
  const sortOrder = mode === 'main' ? Math.min(0, ...orders) - 1 : Math.max(-1, ...orders) + 1;
  await db.$transaction(async (tx) => {
    await tx.productImage.create({ data: { productId, url, sortOrder, alt: { uz: pick(product.name, 'uz') } } });
    await tx.aiImage.update({ where: { id: imageId }, data: { productId } });
    await refreshProduct(productId, tx);
  });
  await audit(userId, 'ai.image.use', 'product', productId, { imageId, mode });
  refreshSite();
  return { url };
}

export async function imageHistory(take = 18) {
  const rows = await db.aiImage.findMany({
    orderBy: { createdAt: 'desc' }, take,
    select: { id: true, productId: true, sourceUrl: true, style: true, model: true, width: true, height: true, usedUrl: true, createdAt: true },
  });
  return rows.map((row) => ({ ...row, url: imageUrl(row.id), createdAt: row.createdAt.toISOString() }));
}
export type HistoryImage = Awaited<ReturnType<typeof imageHistory>>[number];

// ───────────── Sarf va sozlama holati ─────────────

/** 1 mln token narxi (AQSh dollari): faqat aniq ma'lum bo'lgan modellar. */
const PRICES: Record<string, [input: number, output: number]> = {
  'claude-opus-5-5': [4, 20], 'claude-opus-5': [5, 25], 'claude-opus-4-8': [5, 25], 'claude-sonnet-5-5': [2, 10],
};

export async function usageData(days = 30) {
  const since = dayStart(shift(today(), -(days - 1)));
  const [events, recent, images, imageCount, used] = await Promise.all([
    db.aiEvent.findMany({ where: { createdAt: { gte: since } }, select: { kind: true, provider: true, model: true, ok: true, inputTokens: true, outputTokens: true, ms: true, createdAt: true } }),
    db.aiEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 25 }),
    imageHistory(12),
    db.aiImage.count(),
    db.aiImage.count({ where: { usedUrl: { not: null } } }),
  ]);
  const byModel = new Map<string, { model: string; provider: string; calls: number; failed: number; input: number; output: number; ms: number; cost: number | null }>();
  const byKind = new Map<string, { kind: string; calls: number; failed: number }>();
  for (const e of events) {
    const m = byModel.get(e.model) ?? { model: e.model, provider: e.provider, calls: 0, failed: 0, input: 0, output: 0, ms: 0, cost: PRICES[e.model] ? 0 : null };
    m.calls++;
    if (!e.ok) m.failed++;
    m.input += e.inputTokens ?? 0;
    m.output += e.outputTokens ?? 0;
    m.ms += e.ms;
    const price = PRICES[e.model];
    if (price && m.cost !== null) m.cost += ((e.inputTokens ?? 0) * price[0] + (e.outputTokens ?? 0) * price[1]) / 1_000_000;
    byModel.set(e.model, m);
    const k = byKind.get(e.kind) ?? { kind: e.kind, calls: 0, failed: 0 };
    k.calls++;
    if (!e.ok) k.failed++;
    byKind.set(e.kind, k);
  }
  const daily = new Map<string, { day: string; ok: number; failed: number }>();
  for (let i = days - 1; i >= 0; i--) {
    const day = shift(today(), -i);
    daily.set(day, { day, ok: 0, failed: 0 });
  }
  for (const e of events) {
    const row = daily.get(dayKey(e.createdAt));
    if (row) row[e.ok ? 'ok' : 'failed']++;
  }
  const models = [...byModel.values()].sort((a, b) => b.calls - a.calls);
  return {
    days,
    calls: events.length,
    failed: events.filter((e) => !e.ok).length,
    images: events.filter((e) => e.kind === 'image' && e.ok).length,
    imageCount, used,
    cost: models.some((m) => m.cost !== null) ? models.reduce((sum, m) => sum + (m.cost ?? 0), 0) : null,
    costPartial: models.some((m) => m.cost === null),
    models: models.map((m) => ({ ...m, avgMs: m.calls ? Math.round(m.ms / m.calls) : 0 })),
    kinds: [...byKind.values()].sort((a, b) => b.calls - a.calls),
    daily: [...daily.values()],
    recent: recent.map((e) => ({ id: e.id, kind: e.kind, provider: e.provider, model: e.model, ok: e.ok, error: e.error, ms: e.ms, input: e.inputTokens, output: e.outputTokens, createdAt: e.createdAt.toISOString() })),
    gallery: images,
  };
}

/** Qaysi imkoniyat ishlaydi, qaysi biri sozlashni talab qiladi. */
export async function aiStatus() {
  const [lastClaude, lastImage, lastCloudflare] = await Promise.all([
    env.anthropic ? db.aiEvent.findFirst({ where: { provider: 'claude' }, orderBy: { createdAt: 'desc' }, select: { ok: true, error: true, createdAt: true } }) : null,
    db.aiEvent.findFirst({ where: { kind: 'image', provider: 'gemini' }, orderBy: { createdAt: 'desc' }, select: { ok: true, error: true } }),
    env.cloudflare ? db.aiEvent.findFirst({ where: { kind: 'image', provider: 'cloudflare' }, orderBy: { createdAt: 'desc' }, select: { ok: true, error: true } }) : null,
  ]);
  const { getSettings } = await import('./settings');
  const { ai } = await getSettings();
  return {
    mode: ai.provider,
    claude: { key: Boolean(env.anthropic), model: CLAUDE_MODEL, last: lastClaude ? { ok: lastClaude.ok, error: lastClaude.error, at: lastClaude.createdAt.toISOString() } : null },
    gemini: { key: Boolean(env.gemini), model: env.gemini?.model ?? null, imageModel: env.gemini?.imageModel ?? null },
    /** Oxirgi rasm so'rovi kvota yo'qligi sababli rad etilgan */
    imageQuota: !env.cloudflare && Boolean(lastImage && !lastImage.ok && lastImage.error?.startsWith('quota')),
    cloudflare: Boolean(env.cloudflare),
    // Oxirgi urinishda Cloudflare tokeni rad etilgan: yangi token kerak
    cloudflareKeyError: lastCloudflare?.error === 'aiImageKey',
    s3: Boolean(env.s3),
  };
}
export type AiStatus = Awaited<ReturnType<typeof aiStatus>>;
