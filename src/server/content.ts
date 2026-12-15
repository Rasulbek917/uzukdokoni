import 'server-only';
import { cache } from 'react';
import { METAL_FILTERS } from '@/lib/catalog';
import { pick } from '@/lib/locale';
import { db } from './db';
import { getSettings } from './settings';

const order = { sortOrder: 'asc' } as const;

export const getNavigation = cache(async (locale: string) => {
  const now = new Date();
  const [categories, collections, stones, promotions, settings] = await Promise.all([
    db.category.findMany({ where: { active: true }, orderBy: order }),
    db.collection.findMany({ where: { active: true }, orderBy: order }),
    db.gemstone.findMany({ where: { active: true }, orderBy: order }),
    db.promotion.findMany({
      where: { active: true, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] },
      orderBy: order,
    }),
    getSettings(),
  ]);
  return {
    categories: categories.map((c) => ({
      slug: c.slug, name: pick(c.name, locale), image: c.image, href: c.href ?? `/catalog?category=${c.slug}`,
      external: Boolean(c.href), inNav: c.showInNav, child: Boolean(c.parentId),
    })),
    collections: collections.map((c) => ({ slug: c.slug, name: c.name, tagline: pick(c.tagline, locale), image: c.image })),
    stones: stones.map((s) => ({ code: s.code, name: pick(s.name, locale), hex: s.hex })),
    metals: [...METAL_FILTERS],
    promotions: promotions.map((p) => ({ id: p.id, text: pick(p.text, locale), href: p.href })),
    contact: { ...settings.contact, hours: pick(settings.contact.hours, locale) },
    footer: { text: pick(settings.footer.text, locale), legal: pick(settings.footer.legal, locale) },
  };
});
export type Navigation = Awaited<ReturnType<typeof getNavigation>>;

export const getHome = cache(async (locale: string) => {
  const [settings, banners, categories, collections, models] = await Promise.all([
    getSettings(),
    db.banner.findMany({ where: { active: true, placement: 'HERO' }, orderBy: order }),
    db.category.findMany({ where: { active: true, showOnHome: true }, orderBy: order }),
    db.collection.findMany({
      where: { active: true }, orderBy: order, include: { _count: { select: { products: { where: { status: 'ACTIVE' } } } } },
    }),
    db.ringModel.findMany({ where: { active: true }, orderBy: order, select: { slug: true, name: true, image: true } }),
  ]);
  return {
    sections: settings.home.sections.filter((s) => s.active).map((s) => s.key),
    banners: banners.map((b) => ({
      id: b.id, title: pick(b.title, locale), subtitle: pick(b.subtitle, locale), button: pick(b.button, locale), href: b.href,
      image: b.image, imageMobile: b.imageMobile ?? b.image, light: b.tone === 'LIGHT',
    })),
    categories: categories.map((c) => ({ slug: c.slug, name: pick(c.name, locale), image: c.image, href: c.href ?? `/catalog?category=${c.slug}` })),
    collections: collections.map((c) => ({
      slug: c.slug, name: c.name, tagline: pick(c.tagline, locale), text: pick(c.description, locale), image: c.image, count: c._count.products,
    })),
    models: models.map((m) => ({ slug: m.slug, name: pick(m.name, locale), image: m.image })),
  };
});
export type HomeData = Awaited<ReturnType<typeof getHome>>;

export const getStores = cache(async (locale: string) => {
  const stores = await db.store.findMany({ where: { active: true }, orderBy: order });
  return stores.map((s) => ({
    id: s.id, name: pick(s.name, locale), address: pick(s.address, locale), landmark: pick(s.landmark, locale), hours: pick(s.hours, locale),
    phone: s.phone, mapUrl: s.mapUrl, pickup: s.pickup,
  }));
});
export type StoreInfo = Awaited<ReturnType<typeof getStores>>[number];
