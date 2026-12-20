import { z } from 'zod';
import { INFO_DEFAULTS } from './info-defaults';

const text = (max = 4000) => z.string().trim().max(max);
export const localized = (max = 4000) => z.object({ uz: text(max), ru: text(max), en: text(max) });
const money = z.number().int().min(0).max(10_000_000_000);
const link = z.union([z.literal(''), z.url({ protocol: /^https?$/ })]);

export const HOME_SECTIONS = [
  'categories', 'bestsellers', 'configurator', 'new', 'collections', 'sale', 'recommended', 'services', 'recent',
] as const;

/** Admin «Sozlamalar» sahifasida tahrirlanadigan qiymatlar. Bazada yo'q kalit standart qiymatini oladi. */
export const settingsSchemas = {
  contact: z.object({
    phone: text(20),
    email: text(120),
    hours: localized(120),
    instagram: link,
    telegram: link,
    facebook: link,
    youtube: link,
  }),
  delivery: z.object({
    courierPrice: money,
    regionalPrice: money,
    freeFrom: money,
    courierDays: localized(60),
    regionalDays: localized(60),
  }),
  configurator: z.object({
    engravingPrice: money,
    discountPct: z.number().int().min(0).max(90),
    productionDays: localized(60),
  }),
  home: z.object({
    sections: z.array(z.object({ key: z.enum(HOME_SECTIONS), active: z.boolean() })),
    popularSearches: z.array(text(40)).max(12),
  }),
  about: z.object({ title: localized(160), lead: localized(600), body: localized(8000), image: text(400) }),
  info: z.object({ delivery: localized(8000), warranty: localized(8000), 'size-guide': localized(8000), care: localized(8000), privacy: localized(8000) }),
  footer: z.object({ text: localized(400), legal: localized(400) }),
  telegram: z.object({
    adminChatIds: text(300).regex(/^[\d\s,-]*$/, 'chatIds'),
  }),
  /** Uzukni matndan yaratish. Kalitlar .env da: ANTHROPIC_API_KEY, GEMINI_API_KEY */
  ai: z.object({ provider: z.enum(['auto', 'claude', 'gemini', 'off']) }),
} as const;

/** «123, -100456» → [123, -100456]. Guruh ID si minus bilan boshlanadi. */
export const parseChatIds = (value: string) =>
  [...new Set(value.split(/[\s,]+/).filter((id) => /^-?\d{3,20}$/.test(id)))];

export type SettingsKey = keyof typeof settingsSchemas;
export type Settings = { [K in SettingsKey]: z.infer<(typeof settingsSchemas)[K]> };

export const DEFAULT_SETTINGS: Settings = {
  contact: {
    phone: '+998710000000',
    email: '',
    hours: { uz: 'Har kuni 10:00–20:00', ru: 'Ежедневно 10:00–20:00', en: 'Daily 10:00–20:00' },
    instagram: '',
    telegram: '',
    facebook: '',
    youtube: '',
  },
  delivery: {
    courierPrice: 50_000,
    regionalPrice: 90_000,
    freeFrom: 5_000_000,
    courierDays: { uz: '1–2 kun', ru: '1–2 дня', en: '1–2 days' },
    regionalDays: { uz: '2–5 kun', ru: '2–5 дней', en: '2–5 days' },
  },
  configurator: {
    engravingPrice: 250_000,
    discountPct: 0,
    productionDays: { uz: '14–21 ish kuni', ru: '14–21 рабочий день', en: '14–21 working days' },
  },
  home: {
    sections: HOME_SECTIONS.map((key) => ({ key, active: true })),
    popularSearches: ['Aurelia', 'Zumrad', 'Nikoh', 'Eternity', 'Safir'],
  },
  about: {
    title: {
      uz: 'Uzuk bir kun uchun olinmaydi',
      ru: 'Кольцо выбирают не на один день',
      en: 'A ring is not chosen for a single day',
    },
    lead: {
      uz: 'ROYAL LUXURY oltin uzuklarni tanlash va buyurtma qilishni aniq va xotirjam jarayonga aylantirish uchun yaratilgan.',
      ru: 'ROYAL LUXURY создан, чтобы выбор и заказ золотого кольца были понятными и спокойными.',
      en: 'ROYAL LUXURY exists to make choosing and ordering a gold ring clear and calm.',
    },
    body: {
      uz: 'Har bir uzuk sahifasida probasi, vazni, toshi va o‘lchami ochiq yozilgan. Narx variantga qarab darhol o‘zgaradi, yashirin qo‘shimcha to‘lov yo‘q.\n\nTayyor modellar ichidan mosini topmasangiz, uzukni o‘zingiz yig‘ing: metall, proba, tosh, o‘lcham va gravyura tanlanadi, natija esa 3D ko‘rinishda shu zahoti chiqadi. Taxminiy narxni ham shu yerda ko‘rasiz.\n\nBuyurtma berilgach menejer siz bilan bog‘lanadi, o‘lchamni aniqlashtiradi va muddatni tasdiqlaydi.',
      ru: 'На странице каждого кольца открыто указаны проба, вес, камень и размер. Цена сразу меняется вместе с вариантом, скрытых доплат нет.\n\nЕсли среди готовых моделей нет подходящей, соберите кольцо сами: выберите металл, пробу, камень, размер и гравировку, а результат тут же появится в 3D. Там же видна ориентировочная цена.\n\nПосле заказа менеджер свяжется с вами, уточнит размер и подтвердит срок.',
      en: 'Every ring page states its fineness, weight, stone and size. The price changes with the variant at once and there are no hidden extras.\n\nIf none of the ready designs fit, build your own: choose the metal, fineness, stone, size and engraving and see the result in 3D straight away, together with an estimated price.\n\nAfter you order, a manager contacts you to check the size and confirm the timing.',
    },
    image: '/media/editorial/nikoh.webp',
  },
  info: INFO_DEFAULTS,
  footer: {
    text: {
      uz: '585 va 750 probali oltin uzuk, bilaguzuk va zanjirlar. Tayyor modellar va siz yaratgan dizayn.',
      ru: 'Кольца, браслеты и цепи из золота 585 и 750 пробы. Готовые модели и ваш собственный дизайн.',
      en: 'Rings, bracelets and necklaces in 585 and 750 gold. Ready designs and your own.',
    },
    legal: { uz: '', ru: '', en: '' },
  },
  telegram: { adminChatIds: '' },
  ai: { provider: 'auto' },
};
