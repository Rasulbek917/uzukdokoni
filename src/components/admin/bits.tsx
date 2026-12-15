import { ArrowLeft, Search } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Head({ title, lead, back, children }: { title: string; lead?: string | undefined; back?: [href: string, label: string]; children?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {back && <Link href={back[0]} className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted transition-colors duration-200 hover:text-ink"><ArrowLeft size={15} strokeWidth={1.5} />{back[1]}</Link>}
        <h1 className="text-[2.25rem] md:text-[2.75rem]">{title}</h1>
        {lead && <p className="mt-2 max-w-[70ch] text-sm text-muted">{lead}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

const TONE: Record<string, string> = {
  NEW: 'bg-gold-dark text-white', CANCELLED: 'bg-white text-muted line-through decoration-1 ring-1 ring-line-strong', DELIVERED: 'bg-[#e8efe6] text-success', READY: 'bg-ink text-white',
  PAID: 'text-success', PENDING: 'text-gold-dark', REFUNDED: 'text-muted', ACTIVE: 'text-success', DRAFT: 'text-gold-dark', ARCHIVED: 'text-muted',
};
export const Badge = ({ tone, children }: { tone: string; children: ReactNode }) => (
  <span className={cn('inline-block rounded-[2px] text-xs font-medium whitespace-nowrap', /^(NEW|DELIVERED|CONFIRMED|PREPARING|READY|SHIPPING|CANCELLED)$/.test(tone) && 'px-2 py-1', TONE[tone] ?? 'bg-ivory px-2 py-1 text-ink')}>{children}</span>
);

export function Panel({ title, note, action, className, children }: { title?: string; note?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn('min-w-0 border border-line bg-white p-5 md:p-6', className)}>
      {title && (
        <div className="mb-5">
          <div className="flex items-baseline justify-between gap-4"><h2 className="text-[1.625rem]">{title}</h2>{action && <div className="shrink-0 text-sm">{action}</div>}</div>
          {note && <p className="mt-1.5 text-xs text-muted">{note}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Keng jadval tor ekranda o'z ichida suriladi, sahifa toshmaydi. */
export function Table({ head, children, empty }: { head: ReactNode[]; children: ReactNode; empty?: string | false }) {
  return (
    <div className="-mx-4 overflow-x-auto border-y border-line bg-white md:mx-0 md:border-x" tabIndex={0} role="region" aria-label="Jadval">
      <table className="w-full min-w-[720px] text-sm [&_td]:py-3.5 [&_td]:pr-5 [&_td]:align-middle [&_th]:pr-5 [&_tr>*:first-child]:pl-4 [&_tr>*:last-child]:pr-4 md:[&_tr>*:first-child]:pl-5 md:[&_tr>*:last-child]:pr-5 [&_tbody_tr]:border-t [&_tbody_tr]:border-line">
        <thead><tr className="text-left text-xs text-muted">{head.map((cell, index) => <th key={index} className="py-3 font-medium">{cell}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
      {empty && <p className="border-t border-line px-4 py-14 text-center text-sm text-muted">{empty}</p>}
    </div>
  );
}

type Query = Record<string, string | undefined>;
export const query = (base: Query, patch: Query) => {
  const params = new URLSearchParams(Object.entries({ ...base, ...patch }).flatMap(([key, value]) => (value ? [[key, value]] : [])));
  return params.size ? `?${params}` : '?';
};

export function Tabs({ name, value, items, params }: { name: string; value: string; items: [value: string, label: string][]; params: Query }) {
  return (
    <nav aria-label="Saralash" className="no-scrollbar -mx-4 mb-5 flex gap-6 overflow-x-auto border-b border-line-strong px-4 text-sm md:mx-0 md:px-0">
      {items.map(([key, label]) => <Link key={key} href={query(params, { [name]: key, page: undefined })} aria-current={key === value ? 'page' : undefined} className={cn('-mb-px shrink-0 border-b-2 py-3 transition-colors duration-200', key === value ? 'border-gold-dark font-semibold' : 'border-transparent text-muted hover:text-ink')}>{label}</Link>)}
    </nav>
  );
}

export function Pager({ page, pages, params }: { page: number; pages: number; params: Query }) {
  if (pages < 2) return null;
  return (
    <nav aria-label="Sahifalar" className="mt-6 flex items-center gap-4 text-sm tabular-nums">
      {page > 1 && <Link href={query(params, { page: String(page - 1) })} className="btn btn-line btn-sm">Oldingi</Link>}
      <span className="text-muted">{page} / {pages}</span>
      {page < pages && <Link href={query(params, { page: String(page + 1) })} className="btn btn-line btn-sm">Keyingi</Link>}
    </nav>
  );
}

/** GET forma: JavaScript'siz ham ishlaydi, holat manzilda qoladi. */
export function SearchForm({ value, placeholder, params, children }: { value: string | undefined; placeholder: string; params: Query; children?: ReactNode }) {
  return (
    <form className="mb-5 flex flex-wrap gap-2">
      {Object.entries(params).map(([key, item]) => item && key !== 'q' && key !== 'page' && <input key={key} type="hidden" name={key} value={item} />)}
      <span className="relative max-w-sm flex-1 basis-52">
        <Search size={16} strokeWidth={1.5} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input name="q" type="search" defaultValue={value} placeholder={placeholder} aria-label={placeholder} className="field pl-10!" />
      </span>
      {children}
      <button type="submit" className="btn btn-line btn-sm">Qidirish</button>
    </form>
  );
}
