'use client';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import Image from 'next/image';
import { useRef, useState, type ReactNode } from 'react';
import { Field } from '@/components/ui/form';
import { useToastError } from '@/hooks/use-shop';
import type { FieldDef, Option } from '@/lib/admin-resources';
import { api, ClientError } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { Localized } from '@/lib/locale';
import { formatDecimal, formatNumber } from '@/lib/money';

/** Server qaytargan xatolar: `name.uz` → `name`, `variants.3.price` o'zicha ham qoladi */
export function fieldErrors(error: unknown): Record<string, string> {
  const details = error instanceof ClientError && Array.isArray(error.details) ? (error.details as { path: string; message: string }[]) : [];
  const result: Record<string, string> = {};
  for (const { path, message } of details) {
    result[path] ??= message;
    result[path.split('.')[0]!] ??= message;
  }
  return result;
}

/** Telefon suratlari 10 MB dan oshadi, Vercel esa bitta so'rovga 4,5 MB ruxsat beradi: katta rasm yuborishdan oldin kichraytiriladi. */
async function shrink(file: File): Promise<Blob> {
  if (file.size < 4_000_000) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.convertToBlob({ type: 'image/webp', quality: 0.92 });
}

export const upload = async (kind: 'image' | 'frame' | 'video' | 'glb', file: File) => {
  const form = new FormData();
  form.set('kind', kind);
  form.set('file', kind === 'image' || kind === 'frame' ? await shrink(file) : file, file.name);
  return api<{ url: string; size: number }>('/api/admin/upload', { form });
};

const ACCEPT = { image: 'image/jpeg,image/png,image/webp,image/avif', frame: 'image/jpeg,image/png,image/webp,image/avif', video: 'video/mp4,video/webm', glb: '.glb' };

export function UploadButton({ kind, multiple, label, onDone }: { kind: keyof typeof ACCEPT; multiple?: boolean; label: string; onDone: (urls: string[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [left, setLeft] = useState<[number, number] | null>(null);
  const toastError = useToastError();
  const pick = async (files: File[]) => {
    // 360° kadrlar nomidagi raqam bo'yicha tartiblanadi: 2.jpg < 10.jpg
    files.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    const urls: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        setLeft([index + 1, files.length]);
        urls.push((await upload(kind, file)).url);
      }
    } catch (error) {
      toastError(error);
    }
    setLeft(null);
    // Bir qismi yuklangan 360° to'plam tartibni buzadi, shuning uchun faqat to'lig'i qabul qilinadi
    if (urls.length && (kind !== 'frame' || urls.length === files.length)) onDone(urls);
  };
  return (
    <>
      <input ref={input} type="file" accept={ACCEPT[kind]} multiple={multiple} hidden onChange={(event) => { void pick([...(event.target.files ?? [])]); event.target.value = ''; }} />
      <button type="button" disabled={left !== null} onClick={() => input.current?.click()} className="btn btn-line btn-sm"><Upload size={15} strokeWidth={1.6} />{left ? `Yuklanmoqda ${left[1] > 1 ? `${left[0]} / ${left[1]}` : ''}` : label}</button>
    </>
  );
}

interface NumberProps {
  value: number | null;
  onChange: (value: number | null) => void;
  scale?: number | undefined;
  money?: boolean;
  id?: string;
  className?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string | undefined;
}
/** Qiymat doim butun son (tiyin emas, so'm; mg, µm): ekranda `scale` ga bo'lib ko'rsatiladi. */
export function NumberInput({ value, onChange, scale = 1, money, className, ...props }: NumberProps) {
  const [text, setText] = useState<string | null>(null);
  const shown = value === null ? '' : money ? formatNumber(value) : formatDecimal(value / scale, 'uz', 4);
  return (
    <input
      {...props} inputMode={scale > 1 ? 'decimal' : 'numeric'} value={text ?? shown} className={cn('field tabular-nums', className)}
      onChange={(event) => {
        const raw = event.target.value.replace(/[^\d.,\s ]/g, '');
        setText(raw);
        const clean = raw.replace(/[\s ]/g, '').replace(',', '.');
        const number = Number(clean);
        if (!clean) onChange(null);
        else if (Number.isFinite(number)) onChange(Math.round(number * scale));
      }}
      onBlur={() => setText(null)}
    />
  );
}

export function LocalizedInput({ value, onChange, long, id, invalid, describedBy }: { value: Localized | null; onChange: (value: Localized) => void; long?: boolean | undefined; id?: string; invalid?: boolean; describedBy?: string | undefined }) {
  const now = value ?? { uz: '', ru: '', en: '' };
  return (
    <div className="grid gap-1.5">
      {(['uz', 'ru', 'en'] as const).map((locale) => {
        const props = {
          id: locale === 'uz' ? id : undefined, value: now[locale] ?? '', lang: locale, 'aria-label': locale === 'uz' ? undefined : locale.toUpperCase(), 'aria-invalid': invalid && locale === 'uz' ? true : undefined, 'aria-describedby': describedBy,
          onChange: (event: { target: { value: string } }) => onChange({ ...now, [locale]: event.target.value }), className: cn('field pl-12', long && 'min-h-28 resize-y'),
        };
        return (
          <div key={locale} className="relative">
            <span aria-hidden className="absolute top-3 left-3.5 text-xs font-semibold text-muted uppercase">{locale}</span>
            {long ? <textarea rows={long ? 5 : 2} {...props} /> : <input {...props} />}
          </div>
        );
      })}
    </div>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="flex min-h-11 w-fit items-center gap-3 text-sm"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-5 w-5 accent-[var(--color-ink)]" />{label}</label>;
}

/** Bosiladigan ikki bosqichli tugma: o'chirish va bekor qilish tasodifan bajarilmaydi. */
export function Confirm({ label, question, yes, busy, className, onYes }: { label: ReactNode; question: string; yes: string; busy?: boolean; className?: string; onYes: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" onClick={() => setAsking(true)} className={className ?? 'link-line text-sm text-danger'}>{label}</button>;
  return (
    <span role="alertdialog" aria-label={question} className="flex animate-fade flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {question}
      <button type="button" autoFocus disabled={busy} onClick={() => { setAsking(false); onYes(); }} className="min-h-10 font-semibold text-danger">{yes}</button>
      <button type="button" onClick={() => setAsking(false)} className="min-h-10 text-muted">Yo‘q</button>
    </span>
  );
}

const day = (value: unknown) => (typeof value === 'string' && value ? new Date(new Date(value).getTime() + 5 * 3600_000).toISOString().slice(0, 10) : '');

export function FieldInput({ def, value, onChange, error, options }: { def: FieldDef; value: unknown; onChange: (value: unknown) => void; error?: string | undefined; options: Record<string, Option[]> }) {
  const list = typeof def.options === 'string' ? (options[def.options] ?? []) : (def.options ?? []);
  if (def.type === 'bool') return <Check label={def.label} checked={Boolean(value)} onChange={onChange} />;
  const label = `${def.label}${def.unit ? `, ${def.unit}` : def.type === 'money' ? ', so‘m' : ''}${def.required ? '' : ' (ixtiyoriy)'}`;
  return (
    <Field label={label} error={error} hint={def.hint}>
      {(props) => {
        switch (def.type) {
          case 'localized': return <LocalizedInput id={props.id} invalid={props['aria-invalid']} describedBy={props['aria-describedby']} long={def.long} value={value as Localized} onChange={onChange} />;
          case 'number': case 'money': return <NumberInput {...props} value={value as number | null} scale={def.scale} money={def.type === 'money'} onChange={onChange} />;
          case 'select': return <select {...props} className="field" value={(value as string) ?? ''} onChange={(event) => onChange(event.target.value)}>{!def.required && <option value="">Tanlanmagan</option>}{list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
          case 'multi': {
            const chosen = value as string[];
            return <div id={props.id} role="group" aria-label={def.label} className="flex flex-wrap gap-1.5">{list.map((o) => <button key={o.value} type="button" aria-pressed={chosen.includes(o.value)} onClick={() => onChange(chosen.includes(o.value) ? chosen.filter((v) => v !== o.value) : [...chosen, o.value])} className="choice">{o.label}</button>)}</div>;
          }
          case 'image': case 'glb': return (
            <div id={props.id} className="flex items-center gap-4">
              {value && def.type === 'image' ? <span className="relative h-20 w-28 shrink-0 overflow-hidden bg-cream"><Image src={value as string} alt="" fill sizes="112px" className="object-contain" /></span> : null}
              {value && def.type === 'glb' ? <span className="min-w-0 truncate text-sm">{String(value).split('/').pop()}</span> : null}
              <UploadButton kind={def.type} label={value ? 'Almashtirish' : 'Fayl tanlash'} onDone={([url]) => onChange(url)} />
              {value && !def.required ? <button type="button" aria-label="Olib tashlash" onClick={() => onChange('')} className="icon-btn"><X size={17} /></button> : null}
            </div>
          );
          case 'color': return (
            <div className="flex gap-2">
              <input type="color" aria-label={`${def.label}: rang tanlash`} value={/^#[0-9a-f]{6}$/i.test(String(value)) ? String(value) : '#ffffff'} onChange={(event) => onChange(event.target.value)} className="h-11 w-14 border border-line-strong bg-white p-1" />
              <input {...props} value={(value as string) ?? ''} onChange={(event) => onChange(event.target.value)} className="field" placeholder="#d9b36c" />
            </div>
          );
          case 'date': return <input {...props} type="date" className="field" value={day(value)} onChange={(event) => onChange(event.target.value ? `${event.target.value}T${def.name === 'endsAt' ? '23:59:59' : '00:00:00'}+05:00` : null)} />;
          case 'prices': return <Prices value={value as PriceRow[]} onChange={onChange} />;
          default: return <input {...props} className="field" value={(value as string) ?? ''} onChange={(event) => onChange(event.target.value)} />;
        }
      }}
    </Field>
  );
}

interface PriceRow {
  milliCt: number;
  price: number;
}
function Prices({ value, onChange }: { value: PriceRow[]; onChange: (value: PriceRow[]) => void }) {
  const set = (index: number, patch: Partial<PriceRow>) => onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  return (
    <div>
      {value.map((row, index) => (
        <div key={index} className="mb-1.5 grid grid-cols-[6.5rem_1fr_auto] gap-2">
          <NumberInput aria-label="Karat" value={row.milliCt} scale={1000} onChange={(milliCt) => set(index, { milliCt: milliCt ?? 0 })} />
          <NumberInput aria-label="Narxi, so‘m" value={row.price} money onChange={(price) => set(index, { price: price ?? 0 })} />
          <button type="button" aria-label="O‘chirish" className="icon-btn" onClick={() => onChange(value.filter((_, i) => i !== index))}><Trash2 size={16} strokeWidth={1.5} /></button>
        </div>
      ))}
      <button type="button" className="mt-1 inline-flex min-h-10 items-center gap-2 text-sm font-semibold" onClick={() => onChange([...value, { milliCt: (value.at(-1)?.milliCt ?? 0) + 250, price: value.at(-1)?.price ?? 0 }])}><Plus size={15} />Karat qo‘shish</button>
    </div>
  );
}
