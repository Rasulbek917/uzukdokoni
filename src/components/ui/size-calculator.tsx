'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

const SIZES = Array.from({ length: 21 }, (_, i) => 14 + i / 2);

/** Barmoq aylanasidan o'lcham: O'zbekistonda o'lcham — ichki diametr, mm. */
export function SizeCalculator() {
  const t = useTranslations('pages');
  const locale = useLocale();
  const [value, setValue] = useState('');
  const around = Number(value.replace(',', '.'));
  const exact = around / Math.PI;
  // Oraliqda kattaroq yarim o'lcham olinadi: uzuk siqmasligi kerak
  const size = exact >= 13.7 && exact <= 24.05 ? SIZES.find((s) => s >= exact - 0.1) : undefined;
  const show = (number: number) => String(Math.round(number * 10) / 10).replace('.', locale === 'en' ? '.' : ',');
  return (
    <div>
      <label htmlFor="around" className="block text-sm text-muted">{t('around')}</label>
      <input id="around" inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value.replace(/[^\d.,]/g, '').slice(0, 5))} placeholder="54" className="field mt-1.5 max-w-60 text-xl tabular-nums" />
      <p role="status" className="mt-4 min-h-12 font-display text-3xl">{size ? t('yourSize', { size: show(size) }) : value.length > 1 ? <span className="font-sans text-sm text-danger">{t('sizeRange')}</span> : null}</p>
      <table className="mt-6 w-full max-w-md text-sm tabular-nums">
        <thead><tr className="border-b border-line-strong text-left text-muted"><th className="py-2.5 font-normal">{t('tableSize')}</th><th className="py-2.5 text-right font-normal">{t('tableAround')}</th></tr></thead>
        <tbody>
          {SIZES.map((row) => <tr key={row} aria-current={row === size || undefined} className="border-b border-line transition-colors duration-200 aria-[current=true]:bg-ivory aria-[current=true]:font-semibold"><td className="px-1 py-2">{show(row)}</td><td className="px-1 py-2 text-right">{show(row * Math.PI)}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}
