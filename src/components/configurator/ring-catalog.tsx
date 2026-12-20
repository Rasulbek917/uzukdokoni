import { ArrowLeft, ArrowRight, PenLine, Sparkles } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { pick, type Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { JEWEL_CATEGORIES } from '@/lib/product-kind';
import type { RingBase } from '@/lib/ring-config';
import { db } from '@/server/db';

export const ALL_RINGS = 'all';

/** «Uzuk yaratish» kirish sahifasi: avval bo'limlar, bo'lim ochilganda undagi hamma uzuklar. */
export async function RingCatalog({ bases, category, locale, ai = false }: { bases: RingBase[]; category: string | null; locale: Locale; ai?: boolean }) {
  const t = await getTranslations('custom');
  const rows = await db.category.findMany({
    where: { active: true, href: null, slug: { notIn: JEWEL_CATEGORIES } },
    orderBy: { sortOrder: 'asc' },
    select: { slug: true, name: true, image: true },
  });
  const groups = rows
    .map((row) => ({ ...row, count: bases.filter((b) => b.categories.includes(row.slug)).length }))
    .filter((row) => row.count > 0);
  const open = category === ALL_RINGS ? { slug: ALL_RINGS, name: null } : groups.find((g) => g.slug === category) ?? null;

  if (open) {
    const rings = open.slug === ALL_RINGS ? bases : bases.filter((b) => b.categories.includes(open.slug));
    return (
      <div className="px-5 pb-16 md:px-10 2xl:px-14">
        <header className="pt-6 pb-8 lg:pt-10">
          <Link href="/custom-ring" className="link-line inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-muted"><ArrowLeft size={14} aria-hidden />{t('catalogTitle')}</Link>
          <h1 className="mt-2 text-[2.25rem] md:text-[3rem]">{open.name ? pick(open.name, locale) : t('allRings')}</h1>
          <p className="mt-2 text-muted">{t('chooseRing', { count: rings.length })}</p>
        </header>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
          {rings.map((ring) => (
            <li key={ring.slug}>
              <Link href={{ pathname: '/custom-ring', query: { base: ring.slug } }} className="group block">
                <span className="relative block aspect-square overflow-hidden bg-cream">
                  {ring.image && <Image src={ring.image} alt="" fill sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw" className="object-cover transition-transform duration-700 ease-lux group-hover:scale-[1.05]" />}
                  <span className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 bg-white/90 py-2 text-xs font-semibold opacity-0 transition-opacity duration-300 group-hover:opacity-100 max-md:hidden">{t('editRing')}<ArrowRight size={14} aria-hidden /></span>
                </span>
                <span className="mt-2.5 block text-sm font-semibold">{pick(ring.name, locale)}</span>
                <span className="mt-0.5 block text-[0.8125rem] text-muted tabular-nums">{t('from', { price: formatPrice(ring.price, locale) })}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="px-5 pb-16 md:px-10 2xl:px-14">
      <header className="max-w-2xl pt-6 pb-8 lg:pt-10">
        <h1 className="text-[2.25rem] md:text-[3rem]">{t('title')}</h1>
        <p className="mt-2 text-muted">{t('catalogLead')}</p>
      </header>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <li>
          <Link href={{ pathname: '/custom-ring', query: { new: 1 } }} className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden bg-ink p-4 text-white md:p-6">
            <Sparkles size={28} aria-hidden className="absolute top-4 left-4 text-gold transition-transform duration-500 ease-lux group-hover:rotate-12 md:top-6 md:left-6" />
            <span className="font-display text-xl md:text-2xl">{t('scratch')}</span>
            <span className="mt-1 text-xs text-white/70 md:text-sm">{t('scratchLead')}</span>
          </Link>
        </li>
        {ai && (
          <li>
            <Link href={{ pathname: '/custom-ring', query: { new: 1, ai: 1 } }} className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden bg-gold-dark p-4 text-white md:p-6">
              <PenLine size={28} aria-hidden className="absolute top-4 left-4 transition-transform duration-500 ease-lux group-hover:-rotate-12 md:top-6 md:left-6" />
              <span className="font-display text-xl md:text-2xl">{t('aiTile')}</span>
              <span className="mt-1 text-xs text-white/80 md:text-sm">{t('aiTileLead')}</span>
            </Link>
          </li>
        )}
        {groups.map((group) => (
          <li key={group.slug}>
            <Link href={{ pathname: '/custom-ring', query: { category: group.slug } }} className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden bg-cream p-4 md:p-6">
              {group.image && <Image src={group.image} alt="" fill sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw" className="object-cover transition-transform duration-700 ease-lux group-hover:scale-[1.05]" />}
              <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
              <span className="relative font-display text-xl text-white md:text-2xl">{pick(group.name, locale)}</span>
              <span className="relative mt-1 text-xs text-white/80 md:text-sm">{t('ringsCount', { count: group.count })}</span>
            </Link>
          </li>
        ))}
        <li>
          <Link href={{ pathname: '/custom-ring', query: { category: ALL_RINGS } }} className="group flex aspect-[4/5] flex-col justify-end border border-line p-4 transition-colors duration-300 hover:border-gold md:p-6">
            <span className="font-display text-xl md:text-2xl">{t('allRings')}</span>
            <span className="mt-1 text-xs text-muted md:text-sm">{t('ringsCount', { count: bases.length })}</span>
          </Link>
        </li>
      </ul>
    </div>
  );
}
