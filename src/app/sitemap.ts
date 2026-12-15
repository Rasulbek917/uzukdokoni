import type { MetadataRoute } from 'next';
import { LOCALES } from '@/lib/locale';
import { localePath, siteUrl } from '@/lib/seo';
import { db } from '@/server/db';

export const revalidate = 3600;

const PAGES = ['/', '/catalog', '/collections', '/custom-ring', '/about', '/stores', '/contact', '/delivery', '/warranty', '/size-guide', '/care', '/privacy'];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, collections] = await Promise.all([
    db.product.findMany({ where: { status: 'ACTIVE' }, select: { slug: true, updatedAt: true }, orderBy: { updatedAt: 'desc' } }),
    db.collection.findMany({ where: { active: true }, select: { slug: true } }),
  ]);
  const paths: { path: string; updated?: Date }[] = [
    ...PAGES.map((path) => ({ path })),
    ...collections.map(({ slug }) => ({ path: `/collections/${slug}` })),
    ...products.map(({ slug, updatedAt }) => ({ path: `/product/${slug}`, updated: updatedAt })),
  ];
  return paths.flatMap(({ path, updated }) =>
    LOCALES.map((locale) => ({
      url: siteUrl + localePath(path, locale),
      ...(updated && { lastModified: updated }),
      alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, siteUrl + localePath(path, l)])) },
    })),
  );
}
