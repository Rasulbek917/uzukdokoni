import { z } from 'zod';
import { EMPTY_FILTER } from '@/lib/catalog';
import { LOCALES, pick } from '@/lib/locale';
import { normalizeText } from '@/lib/search-text';
import { getCatalog } from '@/server/catalog';
import { db } from '@/server/db';
import { route } from '@/server/http';
import { getSettings } from '@/server/settings';

export const GET = route(async (request) => {
  const params = request.nextUrl.searchParams;
  const locale = z.enum(LOCALES).catch('uz').parse(params.get('locale'));
  const q = (params.get('q') ?? '').trim().slice(0, 80);
  if (!normalizeText(q)) return { popular: (await getSettings()).home.popularSearches, products: [], links: [], total: 0 };
  const [{ products, total }, categories, collections] = await Promise.all([
    getCatalog({ ...EMPTY_FILTER, q }, locale),
    db.category.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } }),
    db.collection.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } }),
  ]);
  const needle = normalizeText(q);
  const links = [
    ...categories
      .filter((c) => LOCALES.some((l) => normalizeText(pick(c.name, l)).includes(needle)))
      .map((c) => ({ label: pick(c.name, locale), href: c.href ?? `/catalog?category=${c.slug}` })),
    ...collections.filter((c) => normalizeText(c.name).includes(needle)).map((c) => ({ label: c.name, href: `/collections/${c.slug}` })),
  ].slice(0, 5);
  return { popular: [], products: products.slice(0, 8), links, total };
}, { limit: ['search', 120, 60] });
