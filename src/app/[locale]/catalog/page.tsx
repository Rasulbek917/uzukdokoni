import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CatalogView } from '@/components/catalog/catalog-view';
import { filterToParams, parseFilter } from '@/lib/catalog';
import type { Locale } from '@/lib/locale';
import { alternates } from '@/lib/seo';
import { getCatalog, getFacets } from '@/server/catalog';

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const read = async (searchParams: Props['searchParams']) =>
  parseFilter(new URLSearchParams(Object.entries(await searchParams).flatMap(([key, value]) => (typeof value === 'string' ? [[key, value]] : []))));

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'catalog' });
  const filter = await read(searchParams);
  const facets = await getFacets(locale);
  const category = facets.categories.find((c) => c.value === filter.category[0]);
  const only = category && filterToParams(filter).toString() === `category=${category.value}`;
  const path = only ? `/catalog?category=${category.value}` : '/catalog';
  return { title: only ? category.label : t('title'), description: (only && category.description) || t('lead'), alternates: alternates(path, locale), ...(filter.q && { robots: { index: false } }) };
}

export default async function CatalogPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const filter = await read(searchParams);
  const [facets, initial] = await Promise.all([getFacets(locale), getCatalog(filter, locale)]);
  return <CatalogView facets={facets} initial={initial} initialQuery={filterToParams({ ...filter, page: 1 }).toString()} />;
}
