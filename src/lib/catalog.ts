import { GEM_CODES } from './ring-look';

export const SORTS = ['popular', 'priceAsc', 'priceDesc', 'newest', 'discount'] as const;
export type Sort = (typeof SORTS)[number];
export const METAL_FILTERS = ['YELLOW', 'WHITE', 'ROSE', 'TWO_TONE'] as const;
export const STONE_FILTERS = [...GEM_CODES, 'NONE'] as const;
export const GENDER_FILTERS = ['women', 'men'] as const;
export const PAGE_SIZE = 12;

/** Katalog holati to'liq URL'da yashaydi: havolani ulashish va «orqaga» tugmasi ishlaydi. */
export interface CatalogFilter {
  q: string;
  category: string[];
  collection: string[];
  metal: string[];
  purity: number[];
  stone: string[];
  size: number[];
  gender: string[];
  priceMin: number | null;
  priceMax: number | null;
  weightMin: number | null;
  weightMax: number | null;
  sale: boolean;
  stock: boolean;
  isNew: boolean;
  bestseller: boolean;
  sort: Sort;
  page: number;
}

const list = (params: URLSearchParams, key: string, allowed?: readonly string[]) => {
  const values = [...new Set((params.get(key) ?? '').split(',').filter((v) => /^[\w-]{1,60}$/.test(v)))].slice(0, 30);
  return allowed ? values.filter((v) => allowed.includes(v)) : values;
};
const number = (params: URLSearchParams, key: string) => {
  const raw = params.get(key);
  const value = raw ? Number(raw) : NaN;
  return Number.isFinite(value) && value >= 0 && value <= 1e12 ? value : null;
};

export function parseFilter(params: URLSearchParams): CatalogFilter {
  const sort = params.get('sort') as Sort;
  return {
    q: (params.get('q') ?? '').trim().slice(0, 80),
    category: list(params, 'category'),
    collection: list(params, 'collection'),
    metal: list(params, 'metal', METAL_FILTERS),
    purity: list(params, 'purity').map(Number).filter(Number.isInteger),
    stone: list(params, 'stone', STONE_FILTERS),
    size: list(params, 'size').map(Number).filter(Number.isInteger),
    gender: list(params, 'gender', GENDER_FILTERS),
    priceMin: number(params, 'priceMin'),
    priceMax: number(params, 'priceMax'),
    weightMin: number(params, 'weightMin'),
    weightMax: number(params, 'weightMax'),
    sale: params.get('sale') === '1',
    stock: params.get('stock') === '1',
    isNew: params.get('new') === '1',
    bestseller: params.get('best') === '1',
    sort: SORTS.includes(sort) ? sort : 'popular',
    page: Math.min(500, Math.max(1, Math.floor(number(params, 'page') ?? 1))),
  };
}

export function filterToParams(filter: CatalogFilter): URLSearchParams {
  const params = new URLSearchParams();
  const put = (key: string, value: string | number | null | false) => {
    if (value !== '' && value !== null && value !== false) params.set(key, String(value));
  };
  put('q', filter.q);
  for (const key of ['category', 'collection', 'metal', 'purity', 'stone', 'size', 'gender'] as const) put(key, filter[key].join(','));
  for (const key of ['priceMin', 'priceMax', 'weightMin', 'weightMax'] as const) put(key, filter[key]);
  put('sale', filter.sale && 1);
  put('stock', filter.stock && 1);
  put('new', filter.isNew && 1);
  put('best', filter.bestseller && 1);
  put('sort', filter.sort !== 'popular' && filter.sort);
  put('page', filter.page > 1 && filter.page);
  return params;
}

export const EMPTY_FILTER = parseFilter(new URLSearchParams());

export function activeCount(filter: CatalogFilter): number {
  return (
    filter.category.length + filter.collection.length + filter.metal.length + filter.purity.length + filter.stone.length +
    filter.size.length + filter.gender.length + Number(filter.priceMin !== null || filter.priceMax !== null) +
    Number(filter.weightMin !== null || filter.weightMax !== null) +
    Number(filter.sale) + Number(filter.stock) + Number(filter.isNew) + Number(filter.bestseller)
  );
}
