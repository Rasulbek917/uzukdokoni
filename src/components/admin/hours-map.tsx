'use client';
import { useState } from 'react';

const DAYS = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'];
// Bitta rang, ochdan to'qqa: miqdor
const RAMP = ['#f1ebdf', '#e0cca4', '#c6a46c', '#a07b42', '#6e5128'];
const clock = (index: number) => `${String(index * 2).padStart(2, '0')}:00–${String(index * 2 + 2).padStart(2, '0')}:00`;

/** Qaysi kun va soatda ko'proq buyurtma tushadi: menejer navbatini shunga qarab qo'yish uchun. */
export function HoursMap({ hours }: { hours: number[][] }) {
  const [active, setActive] = useState<[day: number, slot: number] | null>(null);
  const most = Math.max(...hours.flat());
  if (!most) return <p className="text-sm text-muted">Bu davrda buyurtma tushmagan.</p>;
  const color = (value: number) => (value ? RAMP[Math.max(1, Math.ceil((value / most) * 4))] : RAMP[0]);
  let best: [number, number] = [0, 0];
  hours.forEach((row, day) => row.forEach((value, slot) => { if (value > hours[best[0]]![best[1]]!) best = [day, slot]; }));
  const [day, slot] = active ?? best;
  return (
    <figure onPointerLeave={() => setActive(null)}>
      <p role="status" className="mb-4 text-sm"><span className="text-muted">{active ? '' : 'Eng gavjum payt: '}</span>{DAYS[day]}, {clock(slot)} <span className="font-semibold tabular-nums">{hours[day]![slot]} ta buyurtma</span></p>
      <div className="grid grid-cols-[2.25rem_repeat(12,minmax(0,1fr))] gap-0.5 text-[0.6875rem] text-muted">
        {hours.map((row, d) => [
          <span key={`d${d}`} className="flex items-center" aria-hidden>{DAYS[d]!.slice(0, 2)}</span>,
          ...row.map((value, s) => <button key={`${d}-${s}`} type="button" aria-label={`${DAYS[d]}, ${clock(s)}: ${value} ta buyurtma`} onPointerEnter={() => setActive([d, s])} onFocus={() => setActive([d, s])} onBlur={() => setActive(null)} className="h-7 cursor-default rounded-[2px] hover:outline-2 hover:outline-offset-0 hover:outline-ink sm:h-8" style={{ background: color(value) }} />),
        ])}
        <span />
        {Array.from({ length: 12 }, (_, s) => <span key={s} aria-hidden className="pt-1 tabular-nums">{s % 2 ? '' : String(s * 2).padStart(2, '0')}</span>)}
      </div>
      <figcaption className="mt-3 flex items-center gap-2 text-xs text-muted">Kam<span className="flex gap-0.5">{RAMP.map((hex) => <span key={hex} className="h-2.5 w-5 rounded-[2px]" style={{ background: hex }} />)}</span>Ko‘p</figcaption>
    </figure>
  );
}
