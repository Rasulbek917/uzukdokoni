import type { Localized } from './locale';

export const REGIONS = {
  'tashkent-city': { uz: 'Toshkent shahri', ru: 'город Ташкент', en: 'Tashkent city' },
  tashkent: { uz: 'Toshkent viloyati', ru: 'Ташкентская область', en: 'Tashkent region' },
  andijan: { uz: 'Andijon viloyati', ru: 'Андижанская область', en: 'Andijan region' },
  bukhara: { uz: 'Buxoro viloyati', ru: 'Бухарская область', en: 'Bukhara region' },
  fergana: { uz: 'Farg‘ona viloyati', ru: 'Ферганская область', en: 'Fergana region' },
  jizzakh: { uz: 'Jizzax viloyati', ru: 'Джизакская область', en: 'Jizzakh region' },
  khorezm: { uz: 'Xorazm viloyati', ru: 'Хорезмская область', en: 'Khorezm region' },
  namangan: { uz: 'Namangan viloyati', ru: 'Наманганская область', en: 'Namangan region' },
  navoiy: { uz: 'Navoiy viloyati', ru: 'Навоийская область', en: 'Navoiy region' },
  kashkadarya: {
    uz: 'Qashqadaryo viloyati',
    ru: 'Кашкадарьинская область',
    en: 'Kashkadarya region',
  },
  karakalpakstan: {
    uz: 'Qoraqalpog‘iston Respublikasi',
    ru: 'Республика Каракалпакстан',
    en: 'Republic of Karakalpakstan',
  },
  samarkand: { uz: 'Samarqand viloyati', ru: 'Самаркандская область', en: 'Samarkand region' },
  sirdarya: { uz: 'Sirdaryo viloyati', ru: 'Сырдарьинская область', en: 'Sirdarya region' },
  surkhandarya: {
    uz: 'Surxondaryo viloyati',
    ru: 'Сурхандарьинская область',
    en: 'Surkhandarya region',
  },
} as const satisfies Record<string, Localized>;
export type RegionCode = keyof typeof REGIONS;
export const REGION_CODES = Object.keys(REGIONS) as [RegionCode, ...RegionCode[]];
