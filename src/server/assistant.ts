import 'server-only';
import { z } from 'zod';
import { pick, type Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { draftSchema, draftToConfig, ringAiBrief } from '@/lib/ring-ai';
import { lookOf, quoteRing } from '@/lib/ring-config';
import { askAi, jsonSchemaOf, type AiTurn } from './ai';
import { getStores } from './content';
import { db } from './db';
import { getRingOptions } from './ring-options';
import { getSettings } from './settings';

/*
 * Saytdagi yon yordamchi: do'kon haqidagi savollarga javob beradi va so'ralsa
 * uzukni noldan chizib, bir oynada ikki xil variant ko'rsatadi.
 */

const LANG: Record<Locale, string> = { uz: 'Uzbek (Latin script)', ru: 'Russian', en: 'English' };
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text);

/** Do'kon haqidagi ma'lumot: sozlamalar, do'konlar, bo'limlar va katalogdan namunalar. */
async function shopFacts(locale: Locale) {
  const [settings, stores, categories, products] = await Promise.all([
    getSettings(),
    getStores(locale),
    db.category.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' }, select: { slug: true, name: true, href: true, _count: { select: { products: true } } } }),
    db.product.findMany({ where: { status: 'ACTIVE' }, orderBy: { popularity: 'desc' }, take: 40, select: { slug: true, name: true, minPrice: true } }),
  ]);
  const { contact, delivery, configurator, info, about } = settings;
  const money = (value: number) => formatPrice(value, locale);
  const fill = (text: string) =>
    text
      .replaceAll('{courierPrice}', money(delivery.courierPrice)).replaceAll('{regionalPrice}', money(delivery.regionalPrice))
      .replaceAll('{freeFrom}', money(delivery.freeFrom)).replaceAll('{courierDays}', pick(delivery.courierDays, locale))
      .replaceAll('{regionalDays}', pick(delivery.regionalDays, locale)).replaceAll('{productionDays}', pick(configurator.productionDays, locale));
  return [
    'Shop: ROYAL LUXURY, a gold jewellery shop in Uzbekistan (585 and 750 gold rings, bracelets, chains and pendants; custom rings made to order).',
    `About: ${clip(pick(about.lead, locale), 600)}`,
    `Contact: phone ${contact.phone}${contact.email ? `, email ${contact.email}` : ''}, hours ${pick(contact.hours, locale)}${contact.telegram ? `, Telegram ${contact.telegram}` : ''}${contact.instagram ? `, Instagram ${contact.instagram}` : ''}.`,
    `Delivery: Tashkent courier ${money(delivery.courierPrice)} (${pick(delivery.courierDays, locale)}), regions ${money(delivery.regionalPrice)} (${pick(delivery.regionalDays, locale)}), free from ${money(delivery.freeFrom)}. Custom rings take ${pick(configurator.productionDays, locale)}.`,
    'Stores:',
    ...stores.map((s) => `- ${s.name}: ${s.address}${s.landmark ? ` (${s.landmark})` : ''}, ${s.hours}, ${s.phone}${s.pickup ? ', pickup available' : ''}`),
    'Catalogue sections (link path):',
    ...categories.map((c) => `- ${pick(c.name, locale)}: ${c.href ?? `/catalog?category=${c.slug}`} (${c._count.products})`),
    'Popular products (name, price from, link path):',
    ...products.map((p) => `- ${pick(p.name, locale)}: ${money(Number(p.minPrice))}, /product/${p.slug}`),
    'Pages: /custom-ring (3D ring builder: catalogue → pick a ring → change it, or build from scratch and place stones anywhere), /stores, /contact, /delivery, /warranty, /size-guide, /care.',
    'Info pages:',
    ...(['delivery', 'warranty', 'size-guide', 'care'] as const).map((key) => `[${key}] ${clip(fill(pick(info[key], locale)), 1500)}`),
  ].join('\n');
}

export const ASSISTANT_TURNS = 16;

export async function askAssistant(turns: AiTurn[], locale: Locale) {
  const options = await getRingOptions();
  const draft = draftSchema(options);
  const schema = z.strictObject({ reply: z.string(), designs: z.array(draft) });
  const system = [
    `You are the friendly online consultant of ROYAL LUXURY. Always answer in ${LANG[locale]}, briefly and warmly (2-5 short sentences, plain text, no markdown tables).`,
    'Answer only from the shop facts below. If you do not know (stock of a size, exact discounts, order status), say so and give the phone number or suggest the contact page. Never invent prices, addresses or promises.',
    'You may mention link paths like /custom-ring or /product/slug; the site turns them into links.',
    '',
    'When the customer asks you to create, draw, design or imagine a ring (or describes the ring they want), put EXACTLY TWO different designs in `designs` (for example: one classic and one bolder; or two colours/stone options) and keep `reply` short, introducing both. Otherwise `designs` must be an empty array.',
    'Each design follows these rules:',
    ringAiBrief(options, locale),
    '',
    '=== Shop facts ===',
    await shopFacts(locale),
  ].join('\n');
  // Suhbat har doim mijoz xabaridan boshlanishi kerak (ikkala xizmat ham shuni talab qiladi)
  const recent = turns.slice(-ASSISTANT_TURNS);
  while (recent[0]?.role === 'assistant') recent.shift();
  const { data } = await askAi(system, recent, schema, jsonSchemaOf(schema), { effort: 'low', kind: 'assistant' });
  const designs = data.designs.slice(0, 2).map((item) => {
    const config = draftToConfig(options, item);
    const model = options.models.find((m) => m.slug === config.model)!;
    return { title: item.title.slice(0, 60), note: item.note.slice(0, 300), config, look: lookOf(model, config), price: quoteRing(options, config)?.total ?? null };
  });
  return { reply: data.reply.slice(0, 2000), designs };
}
