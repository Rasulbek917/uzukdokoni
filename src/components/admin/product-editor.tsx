'use client';
import { ArrowLeft, ArrowRight, ExternalLink, Trash2, X } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { MetalSwatch } from '@/components/ui/bits';
import { Field } from '@/components/ui/form';
import { GENDER, PRODUCT_STATUS } from '@/lib/admin-labels';
import type { ProductInput, VariantInput } from '@/lib/admin-product';
import { SHAPE_OPTIONS } from '@/lib/admin-resources';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/money';
import { formatSize } from '@/lib/product-kind';
import { Head, Panel } from './bits';
import { Check, Confirm, LocalizedInput, NumberInput, UploadButton } from './inputs';
import { useSave } from './use-save';

interface Lists {
  metals: { id: string; code: string; name: string; hex: string; accent: string | null }[];
  purities: { id: string; value: number }[];
  sizes: { id: string; value: number }[];
  gemstones: { id: string; name: string }[];
  collections: { id: string; name: string }[];
  categories: { id: string; name: string; child: boolean }[];
}
const slugify = (text: string) => text.toLowerCase().replace(/[’‘ʻʼ'`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

export function ProductEditor({ id, initial, lists }: { id: string | null; initial: ProductInput; lists: Lists }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const { save, busy, errors } = useSave();
  const dirty = value !== initial;
  const set = (patch: Partial<ProductInput>) => setValue((now) => ({ ...now, ...patch }));
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const submit = async () => {
    const result = await save<{ id: string }>(`/api/admin/products${id ? `/${id}` : ''}`, id ? 'PUT' : 'POST', value);
    if (result && !id) router.replace(`/admin/products/${result.id}`);
  };
  const select = (key: 'collectionId' | 'gemstoneId', label: string, options: { id: string; name: string }[]) => (
    <Field label={label}>{(props) => <select {...props} className="field" value={value[key] ?? ''} onChange={(event) => set({ [key]: event.target.value || null })}><option value="">Tanlanmagan</option>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}</Field>
  );
  return (
    <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <Head title={id ? initial.name.uz : 'Yangi mahsulot'} back={['/admin/products', 'Mahsulotlar']}>
        {id && initial.status === 'ACTIVE' && <a href={`/product/${initial.slug}`} target="_blank" className="btn btn-line btn-sm">Saytda ko‘rish<ExternalLink size={14} /></a>}
      </Head>
      <div className="grid gap-10 pb-24">
        <Panel title="Asosiy">
          <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
            <Field label="Nomi" error={errors.name}>{(props) => <LocalizedInput id={props.id} invalid={props['aria-invalid']} value={value.name} onChange={(name) => set({ name, ...(!id && (!value.slug || value.slug === slugify(value.name.uz)) && { slug: slugify(name.uz) }) })} />}</Field>
            <div className="grid content-start gap-5 sm:grid-cols-2">
              <Field label="Artikul (SKU)" error={errors.sku}>{(props) => <input {...props} className="field" value={value.sku} onChange={(event) => set({ sku: event.target.value })} />}</Field>
              <Field label="Havola nomi" error={errors.slug}>{(props) => <input {...props} className="field" value={value.slug} onChange={(event) => set({ slug: event.target.value })} />}</Field>
              <Field label="Holati">{(props) => <select {...props} className="field" value={value.status} onChange={(event) => set({ status: event.target.value as ProductInput['status'] })}>{Object.entries(PRODUCT_STATUS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>}</Field>
              <Field label="Kim uchun">{(props) => <select {...props} className="field" value={value.gender} onChange={(event) => set({ gender: event.target.value as ProductInput['gender'] })}>{Object.entries(GENDER).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>}</Field>
            </div>
            <div className="flex flex-wrap gap-x-8 lg:col-span-2"><Check label="Yangi mahsulot" checked={value.isNew} onChange={(isNew) => set({ isNew })} /><Check label="Ko‘p sotiladi" checked={value.isBestseller} onChange={(isBestseller) => set({ isBestseller })} /><Check label="Tavsiya etiladi" checked={value.isFeatured} onChange={(isFeatured) => set({ isFeatured })} /></div>
          </div>
        </Panel>
        <Panel title="Kategoriya va xususiyatlar">
          <div role="group" aria-label="Kategoriyalar" className="mb-6 flex flex-wrap gap-1.5">{lists.categories.map((c) => <button key={c.id} type="button" aria-pressed={value.categoryIds.includes(c.id)} onClick={() => set({ categoryIds: toggle(value.categoryIds, c.id) })} className="choice">{c.child && '› '}{c.name}</button>)}</div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {select('collectionId', 'Kolleksiya', lists.collections)}
            {select('gemstoneId', 'Tosh', lists.gemstones)}
            <Field label="Tosh shakli">{(props) => <select {...props} className="field" value={value.stoneShape ?? ''} onChange={(event) => set({ stoneShape: event.target.value || null })}><option value="">Tanlanmagan</option>{SHAPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}</Field>
            <Field label="Tosh vazni, ct">{(props) => <NumberInput {...props} scale={1000} value={value.stoneMilliCt} onChange={(stoneMilliCt) => set({ stoneMilliCt })} />}</Field>
            <Field label="Halqa eni, mm">{(props) => <NumberInput {...props} scale={1000} value={value.bandWidthUm} onChange={(bandWidthUm) => set({ bandWidthUm })} />}</Field>
          </div>
        </Panel>
        <Panel title="Rasmlar" action={<UploadButton kind="image" multiple label="Rasm qo‘shish" onDone={(urls) => setValue((now) => ({ ...now, images: [...now.images, ...urls.map((url) => ({ url, metalId: null }))] }))} />}>
          <p className="mb-4 text-sm text-muted">Birinchi rasm kartochkada, ikkinchisi ustiga borilganda ko‘rinadi. Rasm metallga bog‘lansa, rang tanlanganda almashadi.</p>
          {errors.images && <p role="alert" className="mb-3 text-sm text-danger">Sotuvga chiqarish uchun kamida bitta rasm kerak</p>}
          <Images value={value.images} metals={lists.metals} onChange={(images) => set({ images })} />
        </Panel>
        <Panel title={`Variantlar (${value.variants.length})`}>
          {errors.variants && <p role="alert" className="mb-3 text-sm text-danger">{errors.variants === 'needVariant' ? 'Sotuvga chiqarish uchun kamida bitta faol variant kerak' : 'Variantlarda xato bor: belgilangan kataklarni tekshiring'}</p>}
          <Variants value={value.variants} sku={value.sku} lists={lists} errors={errors} onChange={(variants) => set({ variants })} />
        </Panel>
        <Panel title="360°, 3D va video">
          <div className="grid gap-8 md:grid-cols-3">
            <Media title="360° kadrlar" note="36 yoki 72 ta rasm, bir xil burchakda aylantirib olingan. Fayl nomidagi raqam tartibni belgilaydi." error={errors.frames && 'Kamida 12 kadr kerak'} state={value.frames.length ? `${value.frames.length} kadr yuklangan` : null} onClear={() => set({ frames: [] })}>
              <UploadButton kind="frame" multiple label={value.frames.length ? 'Almashtirish' : 'Kadrlarni yuklash'} onDone={(frames) => set({ frames })} />
            </Media>
            <Media title="3D model (GLB)" note="Kadrlar ham bo‘lsa, xaridor 360° va 3D ko‘rinishni o‘zi almashtiradi." state={value.glbUrl && value.glbUrl.split('/').pop()!} onClear={() => set({ glbUrl: null })}>
              <UploadButton kind="glb" label={value.glbUrl ? 'Almashtirish' : 'GLB yuklash'} onDone={([glbUrl]) => set({ glbUrl: glbUrl! })} />
            </Media>
            <Media title="Video" note="MP4 yoki WebM, 60 MB gacha." state={value.videos.length ? `${value.videos.length} ta video` : null} onClear={() => set({ videos: [] })}>
              <UploadButton kind="video" label="Video qo‘shish" onDone={([url]) => setValue((now) => ({ ...now, videos: [...now.videos, { url: url!, poster: now.images[0]?.url ?? null }] }))} />
            </Media>
          </div>
        </Panel>
        <Panel title="Matnlar"><div className="grid gap-x-8 gap-y-5 lg:grid-cols-2"><Field label="Tavsif" error={errors.description}>{(props) => <LocalizedInput id={props.id} long value={value.description} onChange={(description) => set({ description })} />}</Field><Field label="Parvarish (ixtiyoriy)" error={errors.care}>{(props) => <LocalizedInput id={props.id} long value={value.care} onChange={(care) => set({ care })} />}</Field></div></Panel>
        <Panel title="Qidiruv tizimlari uchun"><div className="grid gap-x-8 gap-y-5 lg:grid-cols-2"><Field label="SEO sarlavha (ixtiyoriy)" error={errors.seoTitle}>{(props) => <LocalizedInput id={props.id} value={value.seoTitle} onChange={(seoTitle) => set({ seoTitle })} />}</Field><Field label="SEO tavsif (ixtiyoriy)" error={errors.seoDescription}>{(props) => <LocalizedInput id={props.id} value={value.seoDescription} onChange={(seoDescription) => set({ seoDescription })} />}</Field></div></Panel>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white px-4 py-3 md:px-8 lg:left-64 lg:px-10">
        {id ? <Confirm label="O‘chirish" question="Mahsulot butunlay o‘chirilsinmi? Sotilganini arxivlang." yes="Ha, o‘chirish" busy={busy} onYes={async () => { if (await save(`/api/admin/products/${id}`, 'DELETE', undefined, 'O‘chirildi')) router.replace('/admin/products'); }} /> : <span />}
        <div className="flex items-center gap-4"><span className="text-sm text-muted">{dirty ? 'Saqlanmagan o‘zgarishlar bor' : ''}</span><button type="submit" disabled={busy || !dirty} className="btn btn-solid btn-sm">{busy ? 'Saqlanmoqda' : 'Saqlash'}</button></div>
      </div>
    </form>
  );
}

function Media({ title, note, state, error, onClear, children }: { title: string; note: string; state: string | null; error?: string | undefined; onClear: () => void; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="font-sans text-sm font-semibold tracking-normal">{title}</h3>
      <p className="mt-1 mb-3 text-[0.8125rem] text-muted">{note}</p>
      {state && <p className="mb-2 flex items-center gap-1 text-sm"><span className="truncate">{state}</span><button type="button" aria-label={`${title}: olib tashlash`} onClick={onClear} className="icon-btn h-9! w-9!"><X size={15} /></button></p>}
      {error && <p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
      {children}
    </div>
  );
}

function Images({ value, metals, onChange }: { value: ProductInput['images']; metals: Lists['metals']; onChange: (value: ProductInput['images']) => void }) {
  const move = (index: number, step: number) => {
    const next = [...value];
    [next[index], next[index + step]] = [next[index + step]!, next[index]!];
    onChange(next);
  };
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-6">
      {value.map((image, index) => (
        <li key={`${image.url}-${index}`}>
          <span className="relative block aspect-square overflow-hidden bg-cream"><Image src={image.url} alt={`${index + 1}-rasm`} fill sizes="220px" className="object-cover" /></span>
          <div className="flex items-center">
            <button type="button" aria-label="Oldinga" disabled={!index} onClick={() => move(index, -1)} className="grid h-9 w-8 place-items-center disabled:opacity-25"><ArrowLeft size={15} /></button>
            <button type="button" aria-label="Keyinga" disabled={index === value.length - 1} onClick={() => move(index, 1)} className="grid h-9 w-8 place-items-center disabled:opacity-25"><ArrowRight size={15} /></button>
            <button type="button" aria-label="O‘chirish" onClick={() => onChange(value.filter((_, i) => i !== index))} className="ml-auto grid h-9 w-8 place-items-center text-danger"><Trash2 size={15} strokeWidth={1.5} /></button>
          </div>
          <select aria-label="Metall" value={image.metalId ?? ''} onChange={(event) => onChange(value.map((row, i) => (i === index ? { ...row, metalId: event.target.value || null } : row)))} className="field text-xs!"><option value="">Barcha metallar</option>{metals.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        </li>
      ))}
    </ul>
  );
}

function Variants({ value, sku, lists, errors, onChange }: { value: VariantInput[]; sku: string; lists: Lists; errors: Record<string, string>; onChange: (value: VariantInput[]) => void }) {
  const [metals, setMetals] = useState<string[]>([]);
  const [purities, setPurities] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [weightMg, setWeight] = useState<number | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [quantity, setQuantity] = useState<number | null>(0);
  const [percent, setPercent] = useState<number | null>(null);
  const set = (index: number, patch: Partial<VariantInput>) => onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const generate = () => {
    const taken = new Set(value.map((v) => [v.metalId, v.purityId, v.sizeId].join()));
    const added = metals.flatMap((metalId) => purities.flatMap((purityId) => (sizes.length ? sizes : [null]).flatMap((sizeId): VariantInput[] => {
      if (taken.has([metalId, purityId, sizeId].join())) return [];
      const metal = lists.metals.find((m) => m.id === metalId)!;
      const size = lists.sizes.find((s) => s.id === sizeId);
      return [{ id: null, sku: [sku || 'RL', metal.code.slice(0, 2), lists.purities.find((p) => p.id === purityId)!.value, size?.value].filter(Boolean).join('-'), metalId, purityId, sizeId, weightMg: weightMg ?? 0, price: price ?? 0, oldPrice: null, active: true, quantity: quantity ?? 0, quantityWas: 0, lowStock: 2 }];
    })));
    onChange([...value, ...added]);
  };
  /** Chegirma eski narxdan hisoblanadi va mingga yaxlitlanadi; 0 — chegirmani bekor qiladi. */
  const discount = () => {
    if (percent === null) return;
    onChange(value.map((row) => { const base = row.oldPrice ?? row.price; return percent > 0 && percent < 100 ? { ...row, oldPrice: base, price: Math.round((base * (100 - percent)) / 100_000) * 1000 } : { ...row, oldPrice: null, price: base }; }));
  };
  const chips = (label: string, options: { id: string; name: React.ReactNode }[], chosen: string[], setChosen: (v: string[]) => void) => (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5"><span className="w-16 text-sm text-muted">{label}</span>{options.map((o) => <button key={o.id} type="button" aria-pressed={chosen.includes(o.id)} onClick={() => setChosen(toggle(chosen, o.id))} className="choice min-h-9! px-2.5!">{o.name}</button>)}</div>
  );
  const error = (index: number, key: string) => Boolean(errors[`variants.${index}.${key}`]);
  const cell = 'min-h-10! px-2! py-1! text-sm!';
  return (
    <>
      <details className="mb-6 bg-cream p-4 md:p-5" open={!value.length}>
        <summary className="text-sm font-semibold">Variant qo‘shish</summary>
        <div className="mt-4 grid gap-3">
          {chips('Metall', lists.metals.map((m) => ({ id: m.id, name: <><MetalSwatch hex={m.hex} accent={m.accent} />{m.name}</> })), metals, setMetals)}
          {chips('Proba', lists.purities.map((p) => ({ id: p.id, name: p.value })), purities, setPurities)}
          {chips('O‘lcham', lists.sizes.map((s) => ({ id: s.id, name: formatSize(s.value, 'uz') })), sizes, setSizes)}
          <div className="mt-2 flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm text-muted">Vazni, g<NumberInput scale={1000} value={weightMg} onChange={setWeight} className="w-28! text-ink" /></label>
            <label className="grid gap-1 text-sm text-muted">Narxi, so‘m<NumberInput money value={price} onChange={setPrice} className="w-44! text-ink" /></label>
            <label className="grid gap-1 text-sm text-muted">Soni<NumberInput value={quantity} onChange={setQuantity} className="w-24! text-ink" /></label>
            <button type="button" disabled={!metals.length || !purities.length || !weightMg || !price} onClick={generate} className="btn btn-solid btn-sm">Qo‘shish</button>
          </div>
        </div>
      </details>
      {value.length > 0 && (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-3"><label className="grid gap-1 text-sm text-muted">Barcha variantga chegirma, %<NumberInput value={percent} onChange={setPercent} className="w-28! text-ink" /></label><button type="button" onClick={discount} disabled={percent === null || percent > 90} className="btn btn-line btn-sm">{percent === 0 ? 'Chegirmani olib tashlash' : 'Qo‘llash'}</button></div>
          <div className="-mx-4 max-h-[560px] overflow-auto px-4 md:mx-0 md:px-0">
            <table className="w-full min-w-[980px] text-sm [&_td]:py-1.5 [&_td]:pr-2">
              <thead className="sticky top-0 z-[1] bg-white text-left text-xs text-muted"><tr>{['Variant', 'Artikul', 'Vazni, g', 'Narxi, so‘m', 'Eski narxi', 'Omborda', 'Kam chegarasi', 'Sotuvda', ''].map((h) => <th key={h} className="py-2 font-normal">{h}</th>)}</tr></thead>
              <tbody>
                {value.map((row, index) => {
                  const metal = lists.metals.find((m) => m.id === row.metalId);
                  const size = lists.sizes.find((s) => s.id === row.sizeId);
                  const name = `${metal?.name ?? ''} ${lists.purities.find((p) => p.id === row.purityId)?.value ?? ''}${size ? ` / ${formatSize(size.value, 'uz')}` : ''}`;
                  return (
                    <tr key={row.id ?? `${row.metalId}${row.purityId}${row.sizeId}`} className={cn('border-b border-line', !row.active && 'opacity-55')}>
                      <td className="whitespace-nowrap"><span className="inline-flex items-center gap-2">{metal && <MetalSwatch hex={metal.hex} accent={metal.accent} />}{name}</span></td>
                      <td><input aria-label={`${name}: artikul`} aria-invalid={error(index, 'sku')} value={row.sku} onChange={(event) => set(index, { sku: event.target.value })} className={cn('field w-40!', cell)} /></td>
                      <td><NumberInput aria-label={`${name}: vazni`} aria-invalid={error(index, 'weightMg')} scale={1000} value={row.weightMg} onChange={(v) => set(index, { weightMg: v ?? 0 })} className={cn('w-20!', cell)} /></td>
                      <td><NumberInput aria-label={`${name}: narxi`} aria-invalid={error(index, 'price')} money value={row.price} onChange={(v) => set(index, { price: v ?? 0 })} className={cn('w-32!', cell)} /></td>
                      <td><NumberInput aria-label={`${name}: eski narxi`} aria-invalid={error(index, 'oldPrice')} money value={row.oldPrice} onChange={(v) => set(index, { oldPrice: v })} className={cn('w-32!', cell)} /></td>
                      <td><NumberInput aria-label={`${name}: omborda`} value={row.quantity} onChange={(v) => set(index, { quantity: v ?? 0 })} className={cn('w-20!', cell)} /></td>
                      <td><NumberInput aria-label={`${name}: kam chegarasi`} value={row.lowStock} onChange={(v) => set(index, { lowStock: v ?? 0 })} className={cn('w-20!', cell)} /></td>
                      <td><input type="checkbox" aria-label={`${name}: sotuvda`} checked={row.active} onChange={(event) => set(index, { active: event.target.checked })} className="h-5 w-5 accent-[var(--color-ink)]" /></td>
                      <td><button type="button" aria-label={`${name}: o‘chirish`} onClick={() => onChange(value.filter((_, i) => i !== index))} className="icon-btn h-9! w-9!"><Trash2 size={15} strokeWidth={1.5} /></button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted">Eng past narx: {formatPrice(Math.min(...value.filter((v) => v.active).map((v) => v.price), Infinity) === Infinity ? 0 : Math.min(...value.filter((v) => v.active).map((v) => v.price)))}</p>
        </>
      )}
    </>
  );
}
