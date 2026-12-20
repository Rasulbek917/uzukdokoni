'use client';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, Camera, ChevronUp } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { useMe, useToastError } from '@/hooks/use-shop';
import { Link } from '@/i18n/routing';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { pick, type Locale } from '@/lib/locale';
import { formatDecimal, formatPrice } from '@/lib/money';
import { DEFAULT_CONFIG, fitConfig, lookOf, quoteRing, ringConfigSchema, type RingConfig, type RingOptions } from '@/lib/ring-config';
import { localePath } from '@/lib/seo';
import { useShop, useUi } from '@/store/shop';
import type { RingView } from '@/three/ring-stage';
import { AiPanel } from './ai-panel';
import { Extras, Options, type ExtraPick } from './options';
import type { RingCanvasHandle } from './ring-canvas';
import { RingStage } from './ring-stage';

const TryOn = lazy(() => import('../try-on/try-on'));

interface Props {
  options: RingOptions;
  initial: RingConfig;
  productionDays: string;
  missing: boolean;
  /** Noldan yasash: tosh qo'yish rejimi darhol yoqiladi */
  scratch?: boolean;
  /** Sun'iy intellekt ulangan bo'lsa matndan yaratish oynasi chiqadi; `ai` — uni darhol ochish */
  aiEnabled?: boolean;
  ai?: boolean;
}

export function Configurator({ options, initial, productionDays, missing, scratch = false, aiEnabled = false, ai = false }: Props) {
  const t = useTranslations('custom');
  const p = useTranslations('product');
  const locale = useLocale() as Locale;
  const [config, setConfig] = useState(initial);
  const [text, setText] = useState(initial.engraving?.text ?? '');
  const [view, setView] = useState<RingView>('side');
  const [details, setDetails] = useState(false);
  const [placing, setPlacing] = useState(scratch && !ai);
  const [tryOn, setTryOn] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [extraPick, setExtraPick] = useState<ExtraPick>({ code: 'DIAMOND', milliCt: 50 });
  const canvas = useRef<RingCanvasHandle>(null);
  const toast = useUi((s) => s.toast);
  const open = useUi((s) => s.open);
  const add = useShop((s) => s.add);
  const toastError = useToastError();
  const { data: me } = useMe();

  const change = (patch: Partial<RingConfig>, next?: RingView) => {
    const fitted = fitConfig(options, { ...config, ...patch });
    setConfig(fitted);
    if (patch.engraving && !config.engraving) setText(patch.engraving.text);
    if (next) setView(next === 'stone' && !fitted.stone ? 'side' : next);
    else if (view === 'inner' && !fitted.engraving) setView('side');
  };
  const changeText = (value: string) => {
    setText(value);
    const engraving = ringConfigSchema.shape.engraving.safeParse(config.engraving && { ...config.engraving, text: value });
    if (engraving.success) setConfig({ ...config, engraving: engraving.data });
    setView('inner');
  };
  // Bo'sh yoki ruxsat etilmagan yozuv bilan saqlab bo'lmaydi
  const textOk = !config.engraving || config.engraving.text === text.trim();
  const quote = quoteRing(options, config);
  const model = options.models.find((m) => m.slug === config.model)!;
  const base = config.base ? options.bases.find((b) => b.slug === config.base) ?? null : null;
  const look = useMemo(() => lookOf(model, config, base), [model, config, base]);

  // Bosilgan joyga yangi tosh qo'yiladi; ro'yxatda tosh tanlangan bo'lsa, o'sha tosh ko'chadi
  const place = (angle: number, offset: number) => {
    const extras = config.extras ?? [];
    if (selected !== null && extras[selected]) {
      change({ extras: extras.map((e, i) => (i === selected ? { ...e, angle, offset } : e)) });
      return;
    }
    if (extras.length >= 24) return setPlacing(false);
    change({ extras: [...extras, { ...extraPick, angle, offset }] });
  };

  // O'zgarmagan dizayn qayta saqlanmaydi: ulashish, saqlash va buyurtma bitta kodni ishlatadi
  const stored = useRef<{ key: string; code: string } | null>(null);
  const store = async () => {
    const key = JSON.stringify([config, me?.user?.id ?? null]);
    if (stored.current?.key !== key) {
      const { code } = await api<{ code: string }>('/api/designs', { json: { config, preview: canvas.current?.snapshot() ?? null } });
      stored.current = { key, code };
    }
    return stored.current.code;
  };
  const submit = useMutation({
    mutationFn: async (action: 'save' | 'share' | 'order') => ({ action, code: await store() }),
    onSuccess: async ({ action, code }) => {
      const url = `${location.origin}${localePath('/custom-ring', locale)}?design=${code}`;
      history.replaceState(null, '', url);
      if (action === 'order') {
        add({ designCode: code, quantity: 1 });
        toast(t('ordered'));
        return open('cart');
      }
      if (action === 'save') return toast(t(me?.user ? 'saved' : 'savedGuest'));
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ title: t('title'), url }).catch(() => undefined);
      await navigator.clipboard.writeText(url).then(() => toast(p('copied')), () => toast(url));
    },
    onError: toastError,
  });
  const restart = () => {
    const fresh = fitConfig(options, base ? { ...DEFAULT_CONFIG, model: base.model, base: base.slug, ...base.start } : DEFAULT_CONFIG);
    setSelected(null);
    setPlacing(false);
    setConfig(fresh);
    setText('');
    setView('side');
    canvas.current?.reset();
    history.replaceState(null, '', `${location.pathname}?${base ? `base=${base.slug}` : `model=${fresh.model}`}`);
  };

  const busy = submit.isPending || !quote || !textOk;
  const rows: [string, number][] = quote
    ? [
        [t('b_metal', { weight: formatDecimal(quote.weightMg / 1000, locale) }), quote.metal], [t('b_stone'), quote.stone], [t('b_design'), quote.design],
        [t('b_labor'), quote.labor], [t('b_engraving'), quote.engraving], [t('b_discount'), -quote.discount],
      ]
    : [];

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(400px,2fr)]">
      <div className="bg-cream max-lg:sticky max-lg:top-[var(--head)] max-lg:z-10 max-lg:transition-[top] max-lg:duration-[450ms] max-lg:ease-lux">
        <RingStage look={look} glb={base || placing || config.extras?.length ? null : model.glbUrl} poster={base?.image ?? model.image} placing={placing} onPlace={place} onPick={(index) => setSelected(selected === index ? null : index)} view={view} onView={setView} handle={canvas} className="h-[42svh] min-h-[250px] lg:sticky lg:top-[var(--head)] lg:h-[calc(100svh-168px)] lg:min-h-[440px] lg:transition-[top] lg:duration-[450ms] lg:ease-lux" />
      </div>

      <div className="bg-white px-5 md:px-10 lg:px-10 2xl:px-14">
        <header className="pt-5 pb-2 lg:pt-8">
          <Link href="/custom-ring" className="link-line inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-muted"><ArrowLeft size={14} aria-hidden />{t('backToCatalog')}</Link>
          <h1 className="mt-2 text-[2.25rem] md:text-[3rem]">{base ? pick(base.name, locale) : t('title')}</h1>
          <p className="mt-2 text-muted">{missing ? t('notFound') : base ? t('baseLead') : t('lead')}</p>
          <button type="button" onClick={() => setTryOn(true)} className="btn btn-line btn-sm mt-4"><Camera size={15} aria-hidden />{t('tryOn')}</button>
        </header>
        {aiEnabled && (
          <AiPanel
            autoFocus={ai}
            className="mb-6"
            onDesign={(next) => {
              setConfig(fitConfig(options, next));
              setText(next.engraving?.text ?? '');
              setSelected(null);
              setPlacing(false);
              setView(next.engraving ? 'inner' : 'side');
              canvas.current?.reset();
            }}
          />
        )}
        <Options options={options} config={config} engravingText={text} onChange={change} onEngravingText={changeText} />
        <Extras options={options} config={config} choice={extraPick} placing={placing} selected={selected} onPick={setExtraPick} onPlacing={(on) => { setPlacing(on); if (on) setView('side'); }} onSelect={setSelected} onChange={(patch) => change(patch)} />
        <div className="flex flex-wrap gap-x-6 gap-y-1 py-5 text-sm">
          <button type="button" disabled={busy} onClick={() => submit.mutate('save')} className="link-line min-h-11 font-semibold">{t('save')}</button>
          <button type="button" disabled={busy} onClick={() => submit.mutate('share')} className="link-line min-h-11 font-semibold">{t('share')}</button>
          <button type="button" onClick={restart} className="link-line min-h-11 text-muted">{t('restart')}</button>
        </div>
        <p className="pb-6 text-[0.8125rem] text-muted">{t('estimateNote', { days: productionDays })}</p>

        <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-10 -mx-5 border-t border-line bg-white px-5 py-3 md:-mx-10 md:px-10 lg:bottom-0 lg:py-5 2xl:-mx-14 2xl:px-14">
          <div className={cn('grid transition-[grid-template-rows] duration-300 ease-lux', details ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
            <dl inert={!details} className="min-h-0 overflow-hidden text-sm tabular-nums">
              {rows.filter(([, value]) => value !== 0).map(([label, value]) => <div key={label} className="flex justify-between gap-4 pb-2"><dt className="text-muted">{label}</dt><dd>{value < 0 ? '−' : ''}{formatPrice(Math.abs(value), locale)}</dd></div>)}
            </dl>
          </div>
          <div className="flex items-center justify-between gap-4">
            <button type="button" aria-expanded={details} onClick={() => setDetails(!details)} className="text-left">
              <span className="flex items-center gap-1 text-xs text-muted">{t('estimate')}<ChevronUp size={14} aria-hidden className={cn('transition-transform duration-300', details && 'rotate-180')} /></span>
              <span data-testid="ring-price" aria-live="polite" className="block text-lg font-semibold tabular-nums md:text-2xl">{quote && formatPrice(quote.total, locale)}</span>
              <span className="sr-only">{t('breakdown')}</span>
            </button>
            <button type="button" disabled={busy} onClick={() => submit.mutate('order')} className="btn btn-solid max-md:min-h-11 max-md:px-4">{t('order')}</button>
          </div>
        </div>
      </div>
      {tryOn && (
        <Suspense fallback={null}>
          <TryOn look={look} onClose={() => setTryOn(false)} />
        </Suspense>
      )}
    </div>
  );
}
