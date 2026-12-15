'use client';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { MetalSwatch } from '@/components/ui/bits';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { pick, type Locale } from '@/lib/locale';
import { formatDecimal } from '@/lib/money';
import { allowedCarats, ENGRAVING_MAX, type RingConfig, type RingOptions } from '@/lib/ring-config';
import { ENGRAVING_FONTS, type StoneShape } from '@/lib/ring-look';
import type { RingView } from '@/three/ring-stage';

const CUTS: Record<StoneShape, string> = {
  ROUND: 'M14 4a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 5 4.5 5-4.5 5-4.5-5L14 9Z',
  OVAL: 'M14 3c-4.4 0-7.5 4.9-7.5 11S9.600 25 14 25s7.500-4.900 7.500-11S18.400 3 14 3Zm0 6 3.200 5-3.200 5-3.200-5L14 9Z',
  PRINCESS: 'M5 5h18v18H5V5Zm9 3.500 5.500 5.500-5.500 5.500L8.500 14 14 8.500Z',
  EMERALD: 'M9.500 3h9L22 6.500v15L18.500 25h-9L6 21.500v-15L9.500 3Zm1.500 5h6v12h-6V8Z',
  HEART: 'M14 24.500S4 18 4 10.700C4 7.200 6.500 5 9.200 5c2.200 0 3.900 1.300 4.800 3.200C14.900 6.300 16.600 5 18.800 5 21.500 5 24 7.200 24 10.700c0 7.300-10 13.800-10 13.800Z',
  PEAR: 'M14 2.500s7.500 8 7.500 14.500a7.500 7.500 0 0 1-15 0C6.500 10.500 14 2.500 14 2.500Zm0 9.500 3 5-3 4-3-4 3-5Z',
  CUSHION: 'M9 4.500c3.500-1 6.500-1 10 0 2.500.7 3.800 2 4.500 4.500 1 3.500 1 6.500 0 10-.7 2.500-2 3.800-4.500 4.500-3.500 1-6.500 1-10 0-2.500-.7-3.800-2-4.500-4.500-1-3.500-1-6.500 0-10C5.200 6.500 6.500 5.200 9 4.500ZM14 9l5 5-5 5-5-5 5-5Z',
};
const CutIcon = ({ shape }: { shape: StoneShape }) => (
  <svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" aria-hidden><path d={CUTS[shape]} /></svg>
);

function Group({ label, value, aside, children }: { label: string; value?: string | undefined; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-b border-line py-6">
      <div className="mb-3.5 flex items-baseline justify-between gap-4">
        <h2 className="font-sans text-sm tracking-normal text-muted">{label}{value && <span className="ml-2 font-medium text-ink">{value}</span>}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

interface Props {
  options: RingOptions;
  config: RingConfig;
  engravingText: string;
  onChange: (patch: Partial<RingConfig>, view?: RingView) => void;
  onEngravingText: (text: string) => void;
}

export function Options({ options, config, engravingText, onChange, onEngravingText }: Props) {
  const t = useTranslations('custom');
  const p = useTranslations('product');
  const locale = useLocale() as Locale;
  const model = options.models.find((m) => m.slug === config.model)!;
  const gems = options.gemstones.filter((g) => model.gemstones.includes(g.code));
  const gem = gems.find((g) => g.code === config.stone?.code);
  const widths = Array.from({ length: (model.maxWidth - model.minWidth) / 500 + 1 }, (_, i) => model.minWidth + i * 500);
  const { stone, engraving } = config;
  return (
    <div>
      <Group label={t('model')} value={pick(model.name, locale)}>
        <div role="radiogroup" aria-label={t('model')} className="grid grid-cols-4 gap-2">
          {options.models.map((item) => (
            <button key={item.slug} type="button" role="radio" aria-checked={item.slug === model.slug} onClick={() => onChange({ model: item.slug }, 'side')} className="group text-left">
              <span className={cn('relative block aspect-square overflow-hidden border bg-cream transition-colors duration-200', item.slug === model.slug ? 'border-ink' : 'border-transparent group-hover:border-gold')}>
                {item.image && <Image src={item.image} alt="" fill sizes="140px" className="object-cover transition-transform duration-500 ease-lux group-hover:scale-[1.05]" />}
              </span>
              <span className={cn('mt-1.5 block truncate text-xs', item.slug === model.slug ? 'font-semibold' : 'text-muted')}>{pick(item.name, locale)}</span>
            </button>
          ))}
        </div>
        {model.description && <p className="mt-3 text-sm text-muted">{pick(model.description, locale)}</p>}
      </Group>

      <Group label={t('metal')} value={pick(options.metals.find((m) => m.code === config.metal)?.name, locale)}>
        <div role="radiogroup" aria-label={t('metal')} className="flex gap-2">
          {options.metals.map((item) => (
            <button key={item.code} type="button" role="radio" aria-checked={item.code === config.metal} aria-label={pick(item.name, locale)} title={pick(item.name, locale)} onClick={() => onChange({ metal: item.code as RingConfig['metal'] })} className={cn('grid h-12 w-12 place-items-center rounded-full border transition-colors duration-200', item.code === config.metal ? 'border-ink' : 'border-transparent hover:border-line-strong')}>
              <MetalSwatch hex={item.hex} size={32} />
            </button>
          ))}
        </div>
      </Group>

      <Group label={t('purity')}>
        <div role="radiogroup" aria-label={t('purity')} className="flex gap-2">
          {options.purities.map(({ value }) => <button key={value} type="button" role="radio" aria-checked={value === config.purity} onClick={() => onChange({ purity: value })} className="choice min-w-20">{value}</button>)}
        </div>
      </Group>

      <Group label={t('stone')} value={stone ? pick(gem?.name, locale) : t('noStone')}>
        {stone && gem ? (
          <div role="radiogroup" aria-label={t('stone')} className="flex flex-wrap gap-2">
            {gems.map((item) => (
              <button key={item.code} type="button" role="radio" aria-checked={item.code === stone.code} onClick={() => onChange({ stone: { ...stone, code: item.code as typeof stone.code } }, 'stone')} className="choice">
                <span aria-hidden className="h-3.5 w-3.5 rotate-45 shadow-[inset_0_0_0_1px_rgb(25_25_25/0.2)]" style={{ background: item.hex }} />{pick(item.name, locale)}
              </button>
            ))}
          </div>
        ) : <p className="text-sm text-muted">{t('noStoneHint')}</p>}
      </Group>

      {stone && gem && (
        <>
          <Group label={t('shape')} value={p(`shape_${stone.shape}`)}>
            <div role="radiogroup" aria-label={t('shape')} className="flex flex-wrap gap-2">
              {(model.stoneShapes as StoneShape[]).map((shape) => (
                <button key={shape} type="button" role="radio" aria-checked={shape === stone.shape} aria-label={p(`shape_${shape}`)} title={p(`shape_${shape}`)} onClick={() => onChange({ stone: { ...stone, shape } }, 'stone')} className="choice h-12 w-12 p-0"><CutIcon shape={shape} /></button>
              ))}
            </div>
          </Group>
          <Group label={t('carat')}>
            <div role="radiogroup" aria-label={t('carat')} className="flex flex-wrap gap-2">
              {allowedCarats(model, gem).map((milliCt) => (
                <button key={milliCt} type="button" role="radio" aria-checked={milliCt === stone.milliCt} onClick={() => onChange({ stone: { ...stone, milliCt } }, 'stone')} className="choice tabular-nums">{t('ct', { value: formatDecimal(milliCt / 1000, locale) })}</button>
              ))}
            </div>
          </Group>
        </>
      )}

      <Group label={t('size')} value={formatDecimal(config.size / 10, locale)} aside={<Link href="/size-guide" target="_blank" className="link-line text-xs font-semibold">{p('sizeGuide')}</Link>}>
        <div role="radiogroup" aria-label={t('size')} className="grid grid-cols-7 gap-1.5">
          {options.sizes.map((size) => <button key={size} type="button" role="radio" aria-checked={size === config.size} onClick={() => onChange({ size }, 'size')} className="choice min-w-0 px-0 tabular-nums">{formatDecimal(size / 10, locale)}</button>)}
        </div>
      </Group>

      <Group label={t('width')} value={t('mm', { value: formatDecimal(config.width / 1000, locale) })}>
        <div role="radiogroup" aria-label={t('width')} className="flex flex-wrap gap-2">
          {widths.map((width) => <button key={width} type="button" role="radio" aria-checked={width === config.width} onClick={() => onChange({ width }, 'band')} className="choice tabular-nums">{formatDecimal(width / 1000, locale)}</button>)}
        </div>
      </Group>

      <Group label={t('engraving')}>
        <label className="flex min-h-11 w-fit items-center gap-3 text-sm">
          <input
            type="checkbox" checked={engraving !== null} className="h-5 w-5 accent-[var(--color-ink)]"
            onChange={(event) => onChange({ engraving: event.target.checked ? { kind: 'NAME', text: engravingText.trim() || 'Royal', font: 'SCRIPT' } : null }, event.target.checked ? 'inner' : 'side')}
          />
          {t('engravingOn')}
        </label>
        {engraving && (
          <div className="mt-3 animate-fade">
            <div role="radiogroup" aria-label={t('engraving')} className="flex gap-2">
              {(['NAME', 'DATE', 'TEXT'] as const).map((kind) => <button key={kind} type="button" role="radio" aria-checked={kind === engraving.kind} onClick={() => onChange({ engraving: { ...engraving, kind } }, 'inner')} className="choice flex-1">{t(`kind_${kind}`)}</button>)}
            </div>
            <EngravingInput key={engraving.kind} kind={engraving.kind} value={engravingText} onChange={onEngravingText} />
            <div role="radiogroup" aria-label={t('font')} className="mt-4 flex gap-2">
              {ENGRAVING_FONTS.map((font) => (
                <button key={font} type="button" role="radio" aria-checked={font === engraving.font} onClick={() => onChange({ engraving: { ...engraving, font } }, 'inner')} className="choice flex-1 text-base" style={{ fontFamily: { SERIF: 'var(--font-display)', SANS: 'var(--font-sans)', SCRIPT: 'var(--font-marck)' }[font] }}>{t(`font_${font}`)}</button>
              ))}
            </div>
          </div>
        )}
      </Group>
    </div>
  );
}

const ALLOWED = /^[\p{Script=Latin}\p{Script=Cyrillic}\d .,&+'’‘ʻ/♥∞-]*$/u;

function EngravingInput({ kind, value, onChange }: { kind: 'NAME' | 'DATE' | 'TEXT'; value: string; onChange: (text: string) => void }) {
  const t = useTranslations('custom');
  const bad = !ALLOWED.test(value);
  return (
    <div className="mt-3">
      <input
        value={value} maxLength={ENGRAVING_MAX} aria-label={t(`kind_${kind}`)} aria-invalid={bad} aria-describedby="engraving-note" placeholder={t(`ph_${kind}`)} inputMode={kind === 'DATE' ? 'decimal' : 'text'}
        onChange={(event) => onChange(event.target.value)} className="field"
      />
      <p id="engraving-note" className={cn('mt-1.5 text-[0.8125rem] tabular-nums', bad ? 'text-danger' : 'text-muted')}>{bad ? t('engravingBad') : t('left', { count: ENGRAVING_MAX - value.length })}</p>
    </div>
  );
}
