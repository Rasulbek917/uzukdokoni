import { TrendingDown, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/cn';
import { formatDecimal, formatPrice } from '@/lib/money';
import { query } from './bits';

export const PERIODS: [days: number, label: string][] = [[7, '7 kun'], [30, '30 kun'], [90, '90 kun'], [365, '1 yil']];

/** Oldingi davrga nisbatan o'zgarish. Bekor qilishda ko'payish yomon, shuning uchun rangi teskari. */
export function Delta({ now, before, dark, bad, points }: { now: number; before: number; dark?: boolean; bad?: boolean; points?: boolean }) {
  const muted = dark ? 'text-sand' : 'text-muted';
  if (now === before) return <span className={cn('text-xs', muted)}>{now ? 'oldingi davr bilan teng' : 'oldingi davrda ham yo‘q'}</span>;
  if (!before) return <span className={cn('text-xs', muted)}>oldingi davrda bo‘lmagan</span>;
  const up = now > before;
  const change = points ? Math.abs(now - before) : Math.abs((now - before) / before) * 100;
  const good = up !== Boolean(bad);
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-x-1.5 text-xs', muted)}>
      <span className={cn('inline-flex items-center gap-1 font-semibold tabular-nums', good ? (dark ? 'text-[#a5c9ae]' : 'text-success') : dark ? 'text-[#eba79d]' : 'text-danger')}>
        <Icon size={14} strokeWidth={1.8} aria-hidden />{up ? '+' : '−'}{formatDecimal(change, 'uz', change < 10 ? 1 : 0)}{points ? ' foiz punkt' : '%'}
      </span>
      oldingi davrga nisbatan
    </span>
  );
}

export interface Kpi {
  label: string;
  value: string;
  now: number;
  before: number;
  bad?: boolean;
  points?: boolean;
}
export const kpis = ({ now, before }: { now: KpiSource; before: KpiSource }): Kpi[] => [
  { label: 'Sotuvlar', value: `${now.sold} ta`, now: now.sold, before: before.sold },
  { label: 'O‘rtacha chek', value: formatPrice(now.average), now: now.average, before: before.average },
  { label: 'Berilgan buyurtmalar', value: `${now.placed} ta`, now: now.placed, before: before.placed },
  { label: 'Yangi mijozlar', value: `${now.customers} kishi`, now: now.customers, before: before.customers },
  { label: 'Bekor qilingan', value: `${formatDecimal(now.cancelled, 'uz', 1)}%`, now: now.cancelled, before: before.cancelled, bad: true, points: true },
];
interface KpiSource {
  sold: number;
  average: number;
  placed: number;
  customers: number;
  cancelled: number;
}

export function KpiRow({ items, dark }: { items: Kpi[]; dark?: boolean }) {
  return (
    <dl className={cn('grid grid-cols-2 gap-px border-y sm:grid-cols-3 xl:grid-cols-5', dark ? 'border-coal-line bg-coal-line' : 'border-line bg-line')}>
      {items.map((item, index) => (
        <div key={item.label} className={cn('flex flex-col px-4 py-4', dark ? 'bg-coal md:px-8 xl:px-5 xl:first:pl-10' : 'bg-white md:px-6', index === items.length - 1 && 'max-sm:col-span-2 sm:max-xl:col-span-2')}>
          <dt className={cn('text-xs', dark ? 'text-sand' : 'text-muted')}>{item.label}</dt>
          <dd className="mt-1.5 text-lg font-semibold tabular-nums md:text-xl">{item.value}</dd>
          <dd className="mt-1"><Delta now={item.now} before={item.before} {...(dark && { dark })} {...(item.bad && { bad: true })} {...(item.points && { points: true })} /></dd>
        </div>
      ))}
    </dl>
  );
}

export function PeriodTabs({ href, active, dark }: { href: string; active: number | null; dark?: boolean }) {
  return (
    <nav aria-label="Davr" className={cn('inline-flex border text-sm', dark ? 'border-coal-line' : 'border-line-strong bg-white')}>
      {PERIODS.map(([days, label]) => (
        <Link
          key={days} href={`${href}${query({}, { days: String(days) })}`} scroll={false} aria-current={days === active ? 'page' : undefined}
          className={cn('flex min-h-10 items-center px-3 transition-colors duration-200 sm:px-4', days === active ? (dark ? 'bg-champagne font-semibold text-coal' : 'bg-ink font-semibold text-white') : dark ? 'text-sand hover:text-white' : 'text-muted hover:text-ink')}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Ulushlar: yozuv tepada, ingichka chiziq pastda. Uzunlik eng kattasiga nisbatan. */
export function Bars({ rows, empty = 'Bu davrda sotuv yo‘q', unit = 'price' }: { rows: { label: string; total: number; count: number; href?: string }[]; empty?: string; unit?: 'price' | 'count' }) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  const size = (row: { total: number; count: number }) => (unit === 'price' ? row.total : row.count);
  const most = Math.max(1, ...rows.map(size));
  const all = rows.reduce((sum, row) => sum + size(row), 0);
  return (
    <ul className="grid grid-cols-1 gap-4 text-sm">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <span>{row.href ? <Link href={row.href} className="link-line">{row.label}</Link> : row.label}{unit === 'price' && <span className="ml-2 text-xs text-muted tabular-nums">{row.count} ta</span>}</span>
            <span className="ml-auto font-medium whitespace-nowrap tabular-nums">{unit === 'price' ? formatPrice(row.total) : `${row.count} ta`}<span className="ml-2 inline-block w-9 text-right text-xs font-normal text-muted">{all ? Math.round((size(row) / all) * 100) : 0}%</span></span>
          </div>
          <span aria-hidden className="mt-1.5 block h-1.5 bg-ivory"><span className="block h-full rounded-r-[3px] bg-gold" style={{ width: `${(size(row) / most) * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}

export function Facts({ rows }: { rows: [label: string, value: string, note?: string][] }) {
  return (
    <dl className="text-sm">
      {rows.map(([label, value, note]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 last:border-0 last:pb-0">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right font-medium tabular-nums">{value}{note && <span className="ml-2 text-xs font-normal text-muted">{note}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
