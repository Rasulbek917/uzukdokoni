'use client';
import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { blankValues, resourceOf, type Option, type ResourceKey, type Values } from '@/lib/admin-resources';
import { cn } from '@/lib/cn';
import { Head } from './bits';
import { Confirm, FieldInput } from './inputs';
import { useSave } from './use-save';

type Row = Values & { id: string };

export function ResourceManager({ resource, items, options }: { resource: ResourceKey; items: Row[]; options: Record<string, Option[]> }) {
  const def = resourceOf(resource);
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const { save, busy } = useSave();
  const move = (index: number, step: number) => {
    const ids = items.map((item) => item.id);
    [ids[index], ids[index + step]] = [ids[index + step]!, ids[index]!];
    void save(`/api/admin/${resource}`, 'PATCH', { ids }, 'Tartib saqlandi');
  };
  return (
    <>
      <Head title={def.title} lead={def.lead}><button type="button" onClick={() => setEditing('new')} className="btn btn-solid btn-sm"><Plus size={16} />{def.add}</button></Head>
      <ul className="border-t border-line-strong">
        {items.map((item, index) => {
          const { title, sub, image, hex } = def.row(item);
          return (
            <li key={item.id} className={cn('flex items-center gap-3 border-b border-line bg-white px-3 py-2.5 last:border-0 md:gap-5 md:px-5', item.active === false && 'text-muted')}>
              {def.sortable && (
                <span className="flex shrink-0 max-md:flex-col">
                  <button type="button" aria-label={`${title}: yuqoriga`} disabled={busy || index === 0} onClick={() => move(index, -1)} className="grid h-9 w-8 place-items-center disabled:opacity-25"><ArrowUp size={16} strokeWidth={1.5} /></button>
                  <button type="button" aria-label={`${title}: pastga`} disabled={busy || index === items.length - 1} onClick={() => move(index, 1)} className="grid h-9 w-8 place-items-center disabled:opacity-25"><ArrowDown size={16} strokeWidth={1.5} /></button>
                </span>
              )}
              {image !== undefined && <span className="relative h-14 w-16 shrink-0 overflow-hidden bg-cream">{image && <Image src={image} alt="" fill sizes="64px" className="object-cover" />}</span>}
              {hex && <span aria-hidden className="h-8 w-8 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgb(25_25_25/0.16)]" style={{ background: hex }} />}
              <button type="button" onClick={() => setEditing(item)} className="min-w-0 flex-1 text-left">
                <span className="block truncate font-medium">{title}</span>
                {sub && <span className="block truncate text-sm text-muted">{sub}</span>}
              </button>
              {item.active === false && <span className="text-xs max-md:hidden">Yashirilgan</span>}
              <button type="button" onClick={() => setEditing(item)} className="link-line shrink-0 text-sm font-semibold">Tahrirlash</button>
            </li>
          );
        })}
      </ul>
      {!items.length && <p className="py-12 text-center text-muted">Hozircha bo‘sh</p>}
      <Dialog open={editing !== null} onClose={() => setEditing(null)} side="right" title={editing === 'new' ? def.add : editing ? def.row(editing).title : ''} className="max-w-[620px]!">
        {editing && <Form key={editing === 'new' ? 'new' : editing.id} resource={resource} item={editing === 'new' ? null : editing} options={options} onDone={() => setEditing(null)} />}
      </Dialog>
    </>
  );
}

function Form({ resource, item, options, onDone }: { resource: ResourceKey; item: Row | null; options: Record<string, Option[]>; onDone: () => void }) {
  const { fields } = resourceOf(resource);
  const [values, setValues] = useState<Values>(() => {
    const blank = blankValues(fields);
    return item ? Object.fromEntries(fields.map((f) => [f.name, f.type === 'prices' ? (item[f.name] as { milliCt: number; price: number }[]).map(({ milliCt, price }) => ({ milliCt, price })) : (item[f.name] ?? (f.type === 'number' || f.type === 'money' ? null : { ...blank }[f.name]))])) : blank;
  });
  const { save, busy, errors } = useSave();
  const url = `/api/admin/${resource}${item ? `/${item.id}` : ''}`;
  const lists = item ? { ...options, categories: (options.categories ?? []).filter((o) => o.value !== item.id) } : options;
  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={async (event) => { event.preventDefault(); if (await save(url, item ? 'PUT' : 'POST', values)) onDone(); }}>
      <div className="grid flex-1 content-start gap-5 overflow-y-auto p-5 md:p-6">
        {fields.map((field) => <FieldInput key={field.name} def={field} value={values[field.name]} error={errors[field.name]} options={lists} onChange={(value) => setValues((now) => ({ ...now, [field.name]: value }))} />)}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4 md:px-6">
        {item ? <Confirm label="O‘chirish" question="Butunlay o‘chirilsinmi?" yes="Ha, o‘chirish" busy={busy} onYes={async () => { if (await save(url, 'DELETE', undefined, 'O‘chirildi')) onDone(); }} /> : <span />}
        <button type="submit" disabled={busy} className="btn btn-solid btn-sm">{busy ? 'Saqlanmoqda' : 'Saqlash'}</button>
      </footer>
    </form>
  );
}
