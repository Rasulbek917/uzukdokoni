'use client';
import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/locale';
import { formatPrice } from '@/lib/money';

interface Day {
  day: string;
  total: number;
  count: number;
}
interface Props {
  days: Day[];
  /** Xuddi shu uzunlikdagi oldingi davr, kunma-kun mos */
  before?: Day[];
  unit: 'price' | 'people';
  dark?: boolean;
  label: string;
  empty: string;
  className?: string;
}

const nice = (max: number, whole: boolean) => {
  if (!max) return whole ? 4 : 1;
  const unit = 10 ** Math.floor(Math.log10(max));
  const top = [1, 2, 4, 5, 10].map((k) => k * unit).find((value) => value >= max)!;
  return whole ? Math.max(4, top) : top;
};
const decimal = (value: number) => String(+value.toFixed(1)).replace('.', ',');
const short = (value: number) => (value >= 1e9 ? `${decimal(value / 1e9)} mlrd` : value >= 1e6 ? `${decimal(value / 1e6)} mln` : value >= 1e3 ? `${Math.round(value / 1e3)} ming` : decimal(value));
const date = (day: string) => formatDate(`${day}T00:00:00+05:00`);

/** Uzun davrda kunlar haftaga yoki oyga yig'iladi, aks holda chiziq arraga o'xshab qoladi. */
function group(days: Day[]) {
  const size = days.length > 200 ? 30 : days.length > 62 ? 7 : 1;
  const rows: { label: string; total: number; count: number }[] = [];
  for (let i = 0; i < days.length; i += size) {
    const part = days.slice(i, i + size);
    const [first, last] = [part[0]!, part.at(-1)!];
    rows.push({ label: first === last ? date(first.day) : `${date(first.day)} – ${date(last.day)}`, total: part.reduce((sum, d) => sum + d.total, 0), count: part.reduce((sum, d) => sum + d.count, 0) });
  }
  return rows;
}

export function TrendChart({ days, before, unit, dark, label, empty, className }: Props) {
  const id = useId();
  const rows = group(days);
  const past = before ? group(before) : [];
  const [hover, setHover] = useState<number | null>(null);
  const blank = rows.every((row) => !row.total) && past.every((row) => !row.total);
  const top = nice(Math.max(0, ...rows.map((row) => row.total), ...past.map((row) => row.total)), unit === 'people');
  const x = (index: number) => (rows.length < 2 ? 50 : (index / (rows.length - 1)) * 100);
  const y = (value: number) => 100 - (value / top) * 100;
  const path = (list: { total: number }[]) => list.slice(0, rows.length).map((row, index) => `${index ? 'L' : 'M'}${x(index).toFixed(3)} ${y(row.total).toFixed(3)}`).join('');
  const value = (amount: number) => (unit === 'price' ? formatPrice(amount) : `${amount} kishi`);
  const line = path(rows);
  const active = hover === null ? null : rows[hover];
  const tone = dark
    ? { grid: 'bg-coal-line', text: 'text-sand', now: 'var(--color-champagne)', past: '#77797d', ring: 'var(--color-coal)', tip: 'border-coal-line bg-coal-soft text-white', sub: 'text-sand' }
    : { grid: 'bg-line', text: 'text-muted', now: 'var(--color-gold-dark)', past: '#9a9ca0', ring: 'var(--color-white)', tip: 'border-line-strong bg-white text-ink', sub: 'text-muted' };

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setHover(Math.max(0, Math.min(rows.length - 1, Math.round(((event.clientX - box.left) / box.width) * (rows.length - 1)))));
  };
  const keys = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setHover((now) => Math.max(0, Math.min(rows.length - 1, (now ?? (step > 0 ? -1 : rows.length)) + step)));
  };

  return (
    <figure className={cn('min-w-0', className)}>
      {before && (
        <figcaption className={cn('mb-4 flex flex-wrap gap-x-5 gap-y-1 text-xs', tone.text)}>
          <span className="flex items-center gap-2"><span className="h-0.5 w-5" style={{ background: tone.now }} />Shu davr</span>
          <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed" style={{ borderColor: tone.past }} />Oldingi davr</span>
        </figcaption>
      )}
      <div className="relative flex h-52 pl-14 sm:h-60">
        {(blank ? [0] : [1, 0.75, 0.5, 0.25, 0]).map((share) => (
          <div key={share} aria-hidden className="absolute inset-x-0 flex h-0 items-center" style={{ bottom: `${share * 100}%` }}>
            <span className={cn('w-14 pr-3 text-right text-[0.6875rem] whitespace-nowrap tabular-nums', tone.text)}>{short(top * share)}</span><span className={cn('h-px flex-1', tone.grid)} />
          </div>
        ))}
        <div
          role="img" tabIndex={blank ? -1 : 0} aria-label={`${label}. Kunlarni ko‘rish uchun chap va o‘ng tugmalar.`}
          className="relative h-full flex-1 touch-pan-y outline-offset-4"
          onPointerMove={blank ? undefined : point} onPointerDown={blank ? undefined : point} onPointerLeave={() => setHover(null)} onKeyDown={blank ? undefined : keys} onBlur={() => setHover(null)}
        >
          {blank ? <p className={cn('absolute inset-0 grid place-items-center text-center text-sm', tone.text)}>{empty}</p> : (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full overflow-visible">
              <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={tone.now} stopOpacity={dark ? 0.26 : 0.18} /><stop offset="1" stopColor={tone.now} stopOpacity="0" /></linearGradient></defs>
              {past.length > 1 && <path d={path(past)} fill="none" stroke={tone.past} strokeWidth="1.5" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />}
              {rows.length > 1 && <path d={`${line}L100 100L0 100Z`} fill={`url(#${id})`} />}
              <path d={line} fill="none" stroke={tone.now} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
          )}
          {active && hover !== null && (
            <>
              <span aria-hidden className={cn('absolute inset-y-0 w-px', dark ? 'bg-sand/50' : 'bg-line-strong')} style={{ left: `${x(hover)}%` }} />
              <span aria-hidden className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${x(hover)}%`, top: `${y(active.total)}%`, background: tone.now, boxShadow: `0 0 0 2px ${tone.ring}` }} />
              <div role="status" className={cn('pointer-events-none absolute -top-3 z-10 border px-3.5 py-2.5 text-xs whitespace-nowrap', tone.tip)} style={{ left: `${x(hover)}%`, transform: `translateX(-${x(hover)}%)` }}>
                <p className={tone.sub}>{active.label}</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">{value(active.total)}</p>
                {unit === 'price' && <p className={tone.sub}>{active.count} ta sotuv</p>}
                {past[hover] && <p className={cn('mt-1.5 tabular-nums', tone.sub)}>Oldingi davrda {value(past[hover].total)}</p>}
              </div>
            </>
          )}
        </div>
      </div>
      <div aria-hidden className={cn('mt-2.5 flex justify-between pl-14 text-[0.6875rem]', tone.text)}><span>{date(days[0]!.day)}</span><span>{date(days.at(-1)!.day)}</span></div>
      {!blank && (
        <details className="mt-3 text-sm">
          <summary className={cn('link-line inline-block text-xs', tone.text)}>Jadval ko‘rinishida</summary>
          <div className="mt-3 max-h-72 overflow-auto" tabIndex={0} role="region" aria-label={label}>
            <table className="w-full max-w-2xl tabular-nums">
              <thead><tr className={cn('text-left text-xs', tone.text)}><th className="py-1.5 font-normal">Davr</th><th className="py-1.5 text-right font-normal">Shu davr</th>{before && <th className="py-1.5 pl-4 text-right font-normal">Oldingi davr</th>}</tr></thead>
              <tbody>{rows.map((row, index) => (row.total || past[index]?.total ? <tr key={row.label} className={cn('border-t', dark ? 'border-coal-line' : 'border-line')}><td className="py-1.5">{row.label}</td><td className="py-1.5 text-right">{value(row.total)}</td>{before && <td className="py-1.5 pl-4 text-right">{value(past[index]?.total ?? 0)}</td>}</tr> : null))}</tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
}
