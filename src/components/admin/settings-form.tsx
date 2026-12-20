'use client';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import type { FieldDef, Values } from '@/lib/admin-resources';
import type { Settings, SettingsKey } from '@/lib/settings';
import { Check, FieldInput } from './inputs';
import { useSave } from './use-save';

const text = (name: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({ name, label, type: 'text', ...extra });
const localized = (name: string, label: string, long = false, hint?: string): FieldDef => ({ name, label, type: 'localized', long, required: true, ...(hint && { hint }) });
const MARKUP = '«## » sarlavha, «- » ro‘yxat, bo‘sh qator yangi xatboshi';
const FIELDS: Record<Exclude<SettingsKey, 'home'>, FieldDef[]> = {
  contact: [text('phone', 'Telefon', { required: true, hint: '+998710000000' }), text('email', 'Email'), localized('hours', 'Ish vaqti'), text('telegram', 'Telegram havolasi', { hint: 'https://t.me/…' }), text('instagram', 'Instagram havolasi'), text('facebook', 'Facebook havolasi'), text('youtube', 'YouTube havolasi')],
  delivery: [{ name: 'courierPrice', label: 'Toshkent bo‘ylab', type: 'money', required: true }, { name: 'regionalPrice', label: 'Viloyatlarga', type: 'money', required: true }, { name: 'freeFrom', label: 'Shu summadan bepul', type: 'money', required: true, hint: '0 — bepul yetkazish o‘chiriladi' }, localized('courierDays', 'Toshkentda muddat'), localized('regionalDays', 'Viloyatda muddat')],
  configurator: [{ name: 'engravingPrice', label: 'Gravyura narxi', type: 'money', required: true }, { name: 'discountPct', label: 'Konstruktorga chegirma, %', type: 'number', required: true }, localized('productionDays', 'Tayyorlash muddati')],
  about: [localized('title', 'Sarlavha'), localized('lead', 'Kirish matni', true), localized('body', 'Asosiy matn', true, MARKUP), { name: 'image', label: 'Rasm', type: 'image' }],
  info: [localized('delivery', 'Yetkazib berish va to‘lov', true, `${MARKUP}. {courierPrice}, {courierDays}, {regionalPrice}, {regionalDays}, {freeFrom}, {productionDays} o‘rniga sozlamadagi qiymat qo‘yiladi`), localized('warranty', 'Kafolat va qaytarish', true, MARKUP), localized('size-guide', 'O‘lchamni aniqlash', true, MARKUP), localized('care', 'Parvarish', true, MARKUP), localized('privacy', 'Maxfiylik siyosati', true, MARKUP)],
  telegram: [text('adminChatIds', 'Admin chat ID', { hint: 'Botga /id yozing, kelgan raqamni shu yerga qo‘ying. Bir nechta bo‘lsa vergul bilan: 123456789, -1001234567890 (guruh)' })],
  ai: [{
    name: 'provider', label: 'Qaysi sun’iy intellekt', type: 'select', required: true,
    options: [{ value: 'auto', label: 'Avtomatik (kaliti borini)' }, { value: 'claude', label: 'Claude (Anthropic)' }, { value: 'gemini', label: 'Gemini (Google)' }, { value: 'off', label: 'O‘chirilgan' }],
    hint: 'Kalitlar serverdagi .env faylida: ANTHROPIC_API_KEY va/yoki GEMINI_API_KEY. Avtomatikda ikkalasi bo‘lsa Claude, u ishlamasa Gemini ishlatiladi.',
  }],
  footer: [localized('text', 'Brend haqida qisqa matn', true), { ...localized('legal', 'Yuridik ma’lumot', true, 'STIR, yuridik manzil va hokazo'), required: false }],
};
const SECTIONS: Record<Settings['home']['sections'][number]['key'], string> = { categories: 'Kategoriyalar', bestsellers: 'Eng ko‘p sotilganlar', configurator: 'Uzuk yaratish bloki', new: 'Yangi mahsulotlar', collections: 'Maxsus kolleksiyalar', sale: 'Chegirmadagilar', recommended: 'Siz uchun tavsiyalar', services: 'Xizmatlar', recent: 'Oxirgi ko‘rilganlar' };

export function SettingsForm({ name, initial }: { name: SettingsKey; initial: Settings[SettingsKey] }) {
  const [value, setValue] = useState<Values>(initial as unknown as Values);
  const { save, busy, errors } = useSave();
  const home = value as unknown as Settings['home'];
  const move = (index: number, step: number) => {
    const sections = [...home.sections];
    [sections[index], sections[index + step]] = [sections[index + step]!, sections[index]!];
    setValue({ ...value, sections });
  };
  return (
    <form className="max-w-3xl" onSubmit={(event) => { event.preventDefault(); void save(`/api/admin/settings/${name}`, 'PUT', value); }}>
      {name === 'home' ? (
        <>
          <h2 className="mb-3 text-2xl">Bo‘limlar tartibi</h2>
          <ul className="border-t border-line">
            {home.sections.map((section, index) => (
              <li key={section.key} className="flex items-center gap-3 border-b border-line">
                <button type="button" aria-label="Yuqoriga" disabled={!index} onClick={() => move(index, -1)} className="grid h-10 w-8 place-items-center disabled:opacity-25"><ArrowUp size={16} /></button>
                <button type="button" aria-label="Pastga" disabled={index === home.sections.length - 1} onClick={() => move(index, 1)} className="grid h-10 w-8 place-items-center disabled:opacity-25"><ArrowDown size={16} /></button>
                <Check label={SECTIONS[section.key]} checked={section.active} onChange={(active) => setValue({ ...value, sections: home.sections.map((s, i) => (i === index ? { ...s, active } : s)) })} />
              </li>
            ))}
          </ul>
          <label className="mt-7 block text-sm text-muted">Ommabop qidiruvlar (vergul bilan)<input className="field mt-1.5 text-ink" defaultValue={home.popularSearches.join(', ')} onChange={(event) => setValue({ ...value, popularSearches: event.target.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12) })} /></label>
        </>
      ) : (
        <div className="grid gap-6">{FIELDS[name].map((field) => <FieldInput key={field.name} def={field} value={value[field.name]} error={errors[field.name]} options={{}} onChange={(next) => setValue((now) => ({ ...now, [field.name]: next }))} />)}</div>
      )}
      <button type="submit" disabled={busy} className="btn btn-solid mt-8">{busy ? 'Saqlanmoqda' : 'Saqlash'}</button>
    </form>
  );
}
