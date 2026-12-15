'use client';
import { Check, ChevronDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { MetalSwatch } from '@/components/ui/bits';
import { GENDER_FILTERS, METAL_FILTERS, type CatalogFilter } from '@/lib/catalog';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/money';
import { formatSize, JEWEL_CATEGORIES } from '@/lib/product-kind';
import type { Facets } from '@/server/catalog';

type Change = (patch: Partial<CatalogFilter>) => void;
const METALS = {
  YELLOW: { label: 'yellow', hex: '#D9AE62' },
  WHITE: { label: 'white', hex: '#DCDBD7' },
  ROSE: { label: 'rose', hex: '#D9A084' },
  TWO_TONE: { label: 'twoTone', hex: '#DCDBD7', accent: '#D9AE62' },
} as const;
const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

/** Uzuk bo'limlari olib tashlansa, uzuk o'lchami ham tozalanadi: aks holda natija doim bo'sh chiqardi. */
const pickCategory = (filter: CatalogFilter, value: string): Partial<CatalogFilter> => {
  const category = toggle(filter.category, value);
  return { category, ...(category.length && category.every((slug) => JEWEL_CATEGORIES.includes(slug)) && { size: [] }) };
};

export function useChips(filter: CatalogFilter, facets: Facets, change: Change) {
  const t = useTranslations('catalog');
  const card = useTranslations('card');
  const locale = useLocale();
  const chips: { key: string; label: string; remove: () => void }[] = [];
  const add = <K extends 'category' | 'collection' | 'metal' | 'stone' | 'gender' | 'purity' | 'size'>(key: K, label: (value: CatalogFilter[K][number]) => string) => {
    for (const value of filter[key]) chips.push({ key: `${key}-${value}`, label: label(value), remove: () => change({ [key]: toggle(filter[key] as unknown[], value) }) });
  };
  const named = (options: { value: string; label: string }[]) => (value: string) => options.find((o) => o.value === value)?.label ?? value;
  add('category', named(facets.categories));
  add('collection', named(facets.collections));
  add('metal', (value) => t(METALS[value as 'YELLOW'].label));
  add('purity', (value) => card('purity', { value }));
  add('stone', (value) => (value === 'NONE' ? t('noStone') : named(facets.stones)(value)));
  add('size', (value) => t('sizeChip', { value: formatSize(value, locale) }));
  add('gender', (value) => t(value as 'women'));
  if (filter.priceMin !== null || filter.priceMax !== null)
    chips.push({ key: 'price', label: t('priceChip', { from: filter.priceMin === null ? '…' : formatNumber(filter.priceMin), to: filter.priceMax === null ? '…' : formatNumber(filter.priceMax) }), remove: () => change({ priceMin: null, priceMax: null }) });
  if (filter.weightMin !== null || filter.weightMax !== null)
    chips.push({ key: 'weight', label: t('weightChip', { from: filter.weightMin ?? '…', to: filter.weightMax ?? '…' }), remove: () => change({ weightMin: null, weightMax: null }) });
  if (filter.sale) chips.push({ key: 'sale', label: t('onlySale'), remove: () => change({ sale: false }) });
  if (filter.stock) chips.push({ key: 'stock', label: t('onlyStock'), remove: () => change({ stock: false }) });
  if (filter.isNew) chips.push({ key: 'new', label: t('onlyNew'), remove: () => change({ isNew: false }) });
  if (filter.bestseller) chips.push({ key: 'best', label: t('onlyBest'), remove: () => change({ bestseller: false }) });
  return chips;
}

export function Filters({ filter, facets, change }: { filter: CatalogFilter; facets: Facets; change: Change }) {
  const t = useTranslations('catalog');
  const locale = useLocale();
  // Faqat bilaguzuk yoki zanjir tanlanganda uzuk o'lchami kerak emas
  const rings = !filter.category.length || filter.category.some((slug) => !JEWEL_CATEGORIES.includes(slug));
  return (
    <div className="[&>details:first-child]:border-t-0">
      <Section title={t('category')} open>
        {facets.categories.map((o) => <Tick key={o.value} label={o.label} nested={Boolean(o.parentId)} checked={filter.category.includes(o.value)} onChange={() => change(pickCategory(filter, o.value))} />)}
      </Section>
      <Section title={t('price')} open>
        <Range key={`${filter.priceMin}-${filter.priceMax}`} label={t('price')} bounds={facets.price} value={[filter.priceMin, filter.priceMax]} onChange={([priceMin, priceMax]) => change({ priceMin, priceMax })} />
      </Section>
      <Section title={t('metal')} open>
        {METAL_FILTERS.map((code) => (
          <Tick key={code} checked={filter.metal.includes(code)} onChange={() => change({ metal: toggle(filter.metal, code) })} label={<span className="flex items-center gap-2.5"><MetalSwatch hex={METALS[code].hex} accent={(METALS[code] as { accent?: string }).accent ?? null} size={16} />{t(METALS[code].label)}</span>} />
        ))}
      </Section>
      <Section title={t('purity')} open>
        <div className="flex gap-2">
          {facets.purities.map((value) => <button key={value} type="button" aria-pressed={filter.purity.includes(value)} onClick={() => change({ purity: toggle(filter.purity, value) })} className="choice min-w-20">{value}</button>)}
        </div>
      </Section>
      <Section title={t('stone')} open={filter.stone.length > 0}>
        {[...facets.stones, { value: 'NONE', label: t('noStone'), hex: '' }].map((o) => (
          <Tick key={o.value} checked={filter.stone.includes(o.value)} onChange={() => change({ stone: toggle(filter.stone, o.value) })} label={<span className="flex items-center gap-2.5">{o.hex ? <MetalSwatch hex={o.hex} size={16} /> : <span className="h-4 w-4 rounded-full border border-dashed border-line-strong" />}{o.label}</span>} />
        ))}
      </Section>
      {rings && <Section title={t('size')} open={filter.size.length > 0}>
        <div className="grid grid-cols-5 gap-1.5">
          {facets.sizes.map((value) => <button key={value} type="button" aria-pressed={filter.size.includes(value)} onClick={() => change({ size: toggle(filter.size, value) })} className="choice min-w-0 px-1 text-[0.8125rem] tabular-nums">{formatSize(value, locale)}</button>)}
        </div>
      </Section>}
      <Section title={t('gender')} open={filter.gender.length > 0}>
        {GENDER_FILTERS.map((value) => <Tick key={value} label={t(value)} checked={filter.gender.includes(value)} onChange={() => change({ gender: toggle(filter.gender, value) })} />)}
      </Section>
      <Section title={t('collection')} open={filter.collection.length > 0}>
        {facets.collections.map((o) => <Tick key={o.value} label={o.label} checked={filter.collection.includes(o.value)} onChange={() => change({ collection: toggle(filter.collection, o.value) })} />)}
      </Section>
      <Section title={t('weight')} open={filter.weightMin !== null || filter.weightMax !== null}>
        <Range key={`${filter.weightMin}-${filter.weightMax}`} label={t('weight')} decimals bounds={facets.weight} value={[filter.weightMin, filter.weightMax]} onChange={([weightMin, weightMax]) => change({ weightMin, weightMax })} />
      </Section>
      <Section title={t('more')} open>
        <Tick label={t('onlySale')} checked={filter.sale} onChange={() => change({ sale: !filter.sale })} />
        <Tick label={t('onlyStock')} checked={filter.stock} onChange={() => change({ stock: !filter.stock })} />
        <Tick label={t('onlyNew')} checked={filter.isNew} onChange={() => change({ isNew: !filter.isNew })} />
      </Section>
    </div>
  );
}

function Section({ title, open: initial = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initial);
  return (
    <section className="border-t border-line first:border-t-0">
      <h2 className="font-sans text-sm leading-normal font-semibold tracking-normal">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-12 w-full items-center justify-between">
          {title}<ChevronDown size={15} strokeWidth={1.5} className={cn('transition-transform duration-300 ease-lux', open && 'rotate-180')} />
        </button>
      </h2>
      <div inert={!open} className={cn('grid transition-[grid-template-rows] duration-300 ease-lux', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <div className="-mx-1 min-h-0 overflow-hidden px-1"><div className="pt-1 pb-5">{children}</div></div>
      </div>
    </section>
  );
}

function Tick({ label, checked, onChange, nested }: { label: ReactNode; checked: boolean; onChange: () => void; nested?: boolean }) {
  return (
    <label className={cn('group/tick flex min-h-10 items-center gap-3 text-sm lg:min-h-9', nested && 'pl-5')}>
      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
      <span className="grid h-[18px] w-[18px] shrink-0 place-items-center border border-line-strong text-white transition-colors duration-200 group-hover/tick:border-ink peer-checked:border-ink peer-checked:bg-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-dark [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100">
        <Check size={12} strokeWidth={2.4} />
      </span>
      {label}
    </label>
  );
}

type Pair = [number | null, number | null];

/** Ikki tutqichli oraliq: surganda yozuv o'zgaradi, qo'yib yuborilganda filtr ishlaydi. */
function Range({ label, bounds, value, onChange, decimals }: { label: string; bounds: readonly [number, number]; value: Pair; onChange: (value: Pair) => void; decimals?: boolean }) {
  const t = useTranslations('catalog');
  const step = decimals ? 0.1 : 100_000;
  const low = Math.floor(bounds[0] / step) * step;
  const high = Math.ceil(bounds[1] / step) * step;
  const [draft, setDraft] = useState<[number, number]>([value[0] ?? low, value[1] ?? high]);
  const round = (n: number) => (decimals ? Math.round(n * 10) / 10 : Math.round(n));
  const commit = ([from, to]: [number, number] = draft) => {
    const next: Pair = [from <= low ? null : round(from), to >= high ? null : round(to)];
    if (next[0] !== value[0] || next[1] !== value[1]) onChange(next);
  };
  const at = (n: number) => `${high > low ? Math.min(100, Math.max(0, ((n - low) / (high - low)) * 100)) : 0}%`;
  const show = (n: number) => (decimals ? round(n).toString() : formatNumber(round(n)));
  const ends = [{ index: 0, text: t('priceFrom') }, { index: 1, text: t('priceTo') }] as const;
  const place = (index: 0 | 1, n: number): [number, number] => (index === 0 ? [Math.min(n, draft[1]), draft[1]] : [draft[0], Math.max(n, draft[0])]);
  return (
    <div>
      <div className="relative mx-2 h-8">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-line-strong" />
        <span className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-ink" style={{ left: at(draft[0]), right: `calc(100% - ${at(draft[1])})` }} />
        {ends.map(({ index, text }) => (
          <input
            key={index} type="range" min={low} max={high} step={step} value={Math.min(high, Math.max(low, draft[index]))} aria-label={`${label}: ${text}`} aria-valuetext={show(draft[index])}
            onChange={(event) => setDraft(place(index, Number(event.target.value)))} onPointerUp={() => commit()} onKeyUp={() => commit()}
            className="range-thumb"
          />
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {ends.map(({ index, text }) => (
          <label key={index} className="relative block">
            <span className="sr-only">{`${label}: ${text}`}</span>
            <NumberBox value={show(draft[index])} decimals={decimals} onCommit={(n) => {
              const next = n === null ? place(index, index === 0 ? low : high) : place(index, n);
              setDraft(next);
              commit(next);
            }} />
          </label>
        ))}
      </div>
    </div>
  );
}

function NumberBox({ value, decimals, onCommit }: { value: string; decimals?: boolean | undefined; onCommit: (value: number | null) => void }) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    if (text === null) return;
    const clean = decimals ? text.replace(',', '.').replace(/[^\d.]/g, '') : text.replace(/\D/g, '');
    const number = Number(clean);
    onCommit(clean && Number.isFinite(number) ? number : null);
    setText(null);
  };
  return <input inputMode={decimals ? 'decimal' : 'numeric'} value={text ?? value} onFocus={(event) => event.target.select()} onChange={(event) => setText(event.target.value)} onBlur={commit} onKeyDown={(event) => event.key === 'Enter' && commit()} className="field min-h-11 px-2.5 py-1 text-sm tabular-nums" />;
}
