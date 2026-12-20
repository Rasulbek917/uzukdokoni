/*
 * Namuna ma'lumotlar. Qayta ishga tushirish xavfsiz: mavjud yozuvlar o'zgartirilmaydi,
 * faqat yo'qlari qo'shiladi (admin kiritgan o'zgarishlar saqlanadi).
 *
 * `--additions`: faqat keyin qo'shilgan buyumlar (yangi uzuk, bilaguzuk, zanjir) yoziladi. Ishlab turgan do'konda
 * shu kerak: admin o'chirib tashlagan eski namunalar qaytib kelmaydi.
 *
 * `--if-empty`: faqat butunlay yangi (bo'sh) bazaga yoziladi. Har build'da yuradi, ishlab turgan do'konga tegmaydi.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { buildSearchText } from '../src/lib/search-text';
import { JEWEL_CATEGORIES } from '../src/lib/product-kind';
import { DEFAULT_SETTINGS } from '../src/lib/settings';
import { additions, metalKey, products } from './data/products';
import {
  banners, categories, collections, coupons, gemstones, metals, promotions, purities, ringModels, sizes, stores,
} from './data/content';

if (existsSync('.env')) process.loadEnvFile('.env');
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? '' }) });
const media = path.join(process.cwd(), 'public', 'media');
const tr = ([uz, ru, en]: readonly string[]) => ({ uz: uz!, ru: ru!, en: en! });

const GOLD: Record<number, number> = Object.fromEntries(purities.map((p) => [p.value, p.pricePerGram]));
const DENSITY: Record<number, number> = Object.fromEntries(purities.map((p) => [p.value, p.densityMilli]));

/** Tosh narxi: jadvaldagi eng yaqin ikki karat orasida chiziqli hisoblanadi. */
function stonePrice(code: string, milliCt: number) {
  const table = gemstones.find((g) => g.code === code)!.prices;
  if (milliCt <= table[0]![0]) return (table[0]![1] * milliCt) / table[0]![0];
  for (let i = 1; i < table.length; i++) {
    const [c1, p1] = table[i - 1]!;
    const [c2, p2] = table[i]!;
    if (milliCt <= c2) return p1 + ((p2 - p1) * (milliCt - c1)) / (c2 - c1);
  }
  return table.at(-1)![1];
}

/** Bir xil urug'dan bir xil natija: seed har safar bir xil zaxira chiqaradi. */
function random(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

const onlyAdditions = process.argv.includes('--additions');

async function main() {
  if (process.argv.includes('--if-empty') && (await db.category.count())) {
    console.log('Bazada ma’lumot bor: namunalar yozilmadi.');
    return;
  }
  if (!onlyAdditions) await base();
  for (const value of sizes) await db.ringSize.upsert({ where: { value }, update: {}, create: { value } });
  for (const [index, c] of categories.entries()) {
    const { name, description, ...rest } = c;
    if (onlyAdditions && !JEWEL_CATEGORIES.includes(c.slug)) continue;
    await db.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: { ...rest, name: tr(name), description: description && tr(description), sortOrder: index },
    });
    // Ilgari bo'sh va yopiq turgan bo'lim ochiladi; admin unga surat qo'ygan bo'lsa, tegilmaydi
    if (c.image && JEWEL_CATEGORIES.includes(c.slug))
      await db.category.updateMany({
        where: { slug: c.slug, active: false, image: null },
        data: { active: true, showOnHome: true, showInNav: true, image: c.image, description: tr(description!) },
      });
  }
  await addProducts(onlyAdditions ? additions : products);
  if (!onlyAdditions) await extras();
  console.log(`Tayyor: jami ${await db.product.count()} ta buyum, ${await db.productVariant.count()} ta variant.`);
}

/** Ma'lumotnomalar: metall, proba, toshlar, kolleksiyalar, konstruktor modellari */
async function base() {
  for (const [index, m] of metals.entries())
    await db.metal.upsert({
      where: { code: m.code },
      update: {},
      create: { code: m.code, name: tr(m.name), hex: m.hex, hexAccent: m.hexAccent, configurable: !m.hexAccent, sortOrder: index },
    });
  for (const p of purities) await db.goldPurity.upsert({ where: { value: p.value }, update: {}, create: p });
  for (const [index, g] of gemstones.entries())
    await db.gemstone.upsert({
      where: { code: g.code },
      update: {},
      create: {
        code: g.code, name: tr(g.name), hex: g.hex, sortOrder: index,
        prices: { create: g.prices.map(([milliCt, price]) => ({ milliCt, price })) },
      },
    });
  for (const [index, c] of collections.entries())
    await db.collection.upsert({
      where: { slug: c.slug },
      update: {},
      create: { slug: c.slug, name: c.name, tagline: tr(c.tagline), description: tr(c.text), image: `/media/editorial/${c.slug}.webp`, sortOrder: index },
    });
  for (const [index, m] of ringModels.entries())
    await db.ringModel.upsert({
      where: { slug: m.slug },
      update: {},
      create: { ...m, name: tr(m.name), description: tr(m.description), image: `/media/models/${m.slug}.webp`, sortOrder: index },
    });
}

async function addProducts(list: typeof products) {
  const metalIds = Object.fromEntries((await db.metal.findMany()).map((m) => [m.code, m.id]));
  const purityIds = Object.fromEntries((await db.goldPurity.findMany()).map((m) => [m.value, m.id]));
  const sizeIds = Object.fromEntries((await db.ringSize.findMany()).map((m) => [m.value, m.id]));
  const gemIds = Object.fromEntries((await db.gemstone.findMany()).map((m) => [m.code, m.id]));
  const categoryIds = Object.fromEntries((await db.category.findMany()).map((m) => [m.slug, m.id]));
  const collectionIds = Object.fromEntries((await db.collection.findMany()).map((m) => [m.slug, m.id]));

  let created = 0;
  for (const p of list) {
    if (await db.product.findUnique({ where: { slug: p.slug }, select: { id: true } })) continue;
    const index = products.indexOf(p);
    const fresh = additions.indexOf(p);
    const stone = p.gem ?? p.look?.stone ?? null;
    const milliCt = stone ? Math.round(stone.carat * 1000) : null;
    const stoneTotal = stone
      ? // Aylana bo'ylab terilgan mayda toshlar bitta yirik toshdan ancha arzon
        p.gem?.small || p.look?.shape === 'ETERNITY'
        ? Math.round(milliCt! / 50) * stonePrice(stone.type, 50) * 1.15
        : stonePrice(stone.type, milliCt!)
      : 0;
    const extras = (p.look?.pave ? 1_600_000 : 0) + ([p.look?.shape, p.jewel?.pendant?.shape].includes('HALO') ? 1_400_000 : 0) + (p.look?.sides ? 4_800_000 : 0);
    const womens = [160, 165, 170, 175, 180];
    const mens = [190, 195, 200, 205, 210];
    const sizeList = p.sizes ?? (p.gender === 'MEN' ? mens : p.gender === 'UNISEX' ? [165, 170, 175, 180, 190, 200, 210] : womens);
    const middle = p.sizes ? p.sizes[Math.floor(p.sizes.length / 2)]! : p.gender === 'MEN' ? 200 : 175;

    const variants = p.metals.flatMap((metal) =>
      p.purities.flatMap((purity) => {
        const typical = (p.weight * DENSITY[purity]!) / 1000;
        const full = Math.round((typical * GOLD[purity]! + stoneTotal + extras + p.labor) / 10_000) * 10_000;
        const price = p.discount ? Math.round((full * (100 - p.discount)) / 1_000_000) * 10_000 : full;
        return sizeList.map((size) => {
          const key = metalKey(metal);
          const sku = `${p.sku}-${key.split('-').map((k) => k[0]!.toUpperCase()).join('')}${purity === 750 ? 75 : 58}-${size}`;
          const roll = random(sku);
          return {
            sku, price, oldPrice: p.discount ? full : null,
            metalId: metalIds[key.toUpperCase()]!, purityId: purityIds[purity]!, sizeId: sizeIds[size]!,
            weightMg: Math.round((typical * 1000 * size) / middle / 10) * 10,
            quantity: roll < 0.12 ? 0 : 1 + Math.floor(roll * 8),
          };
        });
      }),
    );
    const images = p.metals.flatMap((metal) => {
      const dir = `rings/${p.slug}/${metalKey(metal)}`;
      return ['side', 'stone', 'band']
        .filter((view) => existsSync(path.join(media, `${dir}-${view}.webp`)))
        .map((view) => ({ url: `/media/${dir}-${view}.webp`, metalId: metalIds[metalKey(metal).toUpperCase()]! }));
    });
    if (!images.length) throw new Error(`Surat topilmadi: ${p.slug}. Avval: node scripts/render-images.mjs`);
    const framesDir = path.join(media, '360', p.slug);
    const frames = existsSync(framesDir) ? readdirSync(framesDir).sort() : [];
    const glb = path.join(media, 'glb', `${p.slug}.glb`);
    const cheapest = variants.reduce((a, b) => (b.price < a.price ? b : a));
    const name = tr(p.name);

    // Uzoqdagi bazada (Neon, Prisma Postgres) ichma-ich yozish har variant uchun alohida so'rov yuboradi va juda sekin.
    // Id oldindan beriladi va har bir jadval bitta so'rovda yoziladi.
    const productId = randomUUID();
    const rows = variants.map(({ quantity, ...variant }) => ({ variant: { ...variant, id: randomUUID(), productId }, inventoryId: randomUUID(), quantity }));
    await db.$transaction([
      db.product.create({ data: {
        id: productId, slug: p.slug, sku: p.sku, name, description: tr(p.text), status: 'ACTIVE', gender: p.gender,
        collectionId: collectionIds[p.collection]!, gemstoneId: stone ? gemIds[stone.type]! : null,
        stoneShape: stone?.shape, stoneMilliCt: milliCt, bandWidthUm: Math.round((p.look?.width ?? p.jewel!.width) * 1000),
        isNew: p.isNew ?? false, isBestseller: p.bestseller ?? false, isFeatured: p.featured ?? false,
        minPrice: cheapest.price, minOldPrice: cheapest.oldPrice, discountPct: p.discount ?? 0,
        inStock: variants.some((v) => v.quantity > 0), popularity: (p.bestseller ? 100 : 0) + (p.featured ? 40 : 0) + products.length - index,
        searchText: buildSearchText([
          name, p.sku, collections.find((c) => c.slug === p.collection)!.name,
          gemstones.find((g) => g.code === stone?.type)?.name,
          ...p.categories.map((slug) => categories.find((c) => c.slug === slug)!.name),
        ]),
        // Keyin qo'shilganlar «yangilar» ro'yxatida oldinda turadi, turlari aralash chiqadi
        publishedAt: new Date(Date.now() - (fresh >= 0 ? ((fresh * 11) % additions.length) / 24 : p.isNew ? index : 60 + index) * 86_400_000),
      } }),
      db.productCategory.createMany({ data: p.categories.map((slug) => ({ productId, categoryId: categoryIds[slug]! })) }),
      db.productImage.createMany({ data: images.map((image, sortOrder) => ({ ...image, productId, sortOrder })) }),
      db.product360Frame.createMany({ data: frames.map((file, position) => ({ productId, url: `/media/360/${p.slug}/${file}`, position })) }),
      db.product3DModel.createMany({ data: existsSync(glb) ? [{ productId, url: `/media/glb/${p.slug}.glb`, sizeBytes: statSync(glb).size }] : [] }),
      db.productVariant.createMany({ data: rows.map((row) => row.variant) }),
      db.inventory.createMany({ data: rows.map(({ variant, inventoryId, quantity }) => ({ id: inventoryId, variantId: variant.id, quantity })) }),
      db.inventoryMovement.createMany({ data: rows.filter((row) => row.quantity).map(({ inventoryId, quantity }) => ({ inventoryId, delta: quantity, reason: 'INITIAL' as const })) }),
    ]);
    created++;
  }
  console.log(`${created} ta yangi buyum qo'shildi.`);
}

/** Banner, aksiya, do'kon, kupon va sozlamalar */
async function extras() {
  if (!(await db.banner.count()))
    await db.banner.createMany({
      data: banners.map((b, sortOrder) => ({ ...b, title: tr(b.title), subtitle: tr(b.subtitle), button: tr(b.button), sortOrder })),
    });
  if (!(await db.promotion.count()))
    await db.promotion.createMany({ data: promotions.map((p, sortOrder) => ({ text: tr(p.text), href: p.href, sortOrder })) });
  if (!(await db.store.count()))
    await db.store.createMany({
      data: stores.map((s, sortOrder) => ({ ...s, name: tr(s.name), address: tr(s.address), landmark: tr(s.landmark), hours: tr(s.hours), sortOrder })),
    });
  for (const c of coupons) await db.coupon.upsert({ where: { code: c.code }, update: {}, create: c });
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS))
    await db.siteSettings.upsert({ where: { key }, update: {}, create: { key, value } });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
