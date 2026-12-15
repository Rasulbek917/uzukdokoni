'use client';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useToastError } from '@/hooks/use-shop';
import { api } from '@/lib/api';
import type { IdentityData } from '@/lib/identity';
import { formatDate } from '@/lib/locale';

const day = (value: string) => value && formatDate(`${value}T00:00:00+05:00`);

/** Avval faqat oxirgi raqamlar. To'liq ko'rish alohida so'rov: server huquqni tekshiradi va tarixga yozadi. */
export function IdentityView({ userId, masked, full }: { userId: string; masked: IdentityData; full: boolean }) {
  const toastError = useToastError();
  const [opened, setOpened] = useState<IdentityData | null>(null);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    if (opened) return setOpened(null);
    setBusy(true);
    try {
      setOpened(await api<IdentityData>(`/api/admin/customers/${userId}/identity`, { method: 'POST' }));
    } catch (error) {
      toastError(error);
    } finally {
      setBusy(false);
    }
  };
  const data = opened ?? masked;
  const rows = [['To‘liq ism', data.fullName], ['Tug‘ilgan sana', day(data.birthDate)], ['Pasport yoki ID-karta', data.document], ['JSHSHIR', data.pinfl || 'Kiritilmagan'], ['Berilgan sana', day(data.issuedAt) || 'Kiritilmagan']] as const;
  return (
    <>
      <dl className="text-sm">
        {rows.map(([label, value]) => <div key={label} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 last:border-0"><dt className="text-muted">{label}</dt><dd className="text-right font-medium tabular-nums">{value}</dd></div>)}
      </dl>
      {full && (
        <button type="button" disabled={busy} onClick={() => void toggle()} className="btn btn-line btn-sm mt-4">
          {opened ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}{opened ? 'Yashirish' : 'To‘liq ko‘rish'}
        </button>
      )}
      <p className="mt-3 text-xs text-muted">{full ? 'Har bir ochish «Amallar tarixi»ga yoziladi.' : 'To‘liq raqamni faqat admin ko‘ra oladi.'}</p>
    </>
  );
}
