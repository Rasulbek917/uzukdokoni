'use client';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Field, PhoneInput } from '@/components/ui/form';
import { ROLE } from '@/lib/admin-labels';
import { formatPhone } from '@/lib/phone';
import { Head, Table } from './bits';
import { Check } from './inputs';
import { useSave } from './use-save';

interface Staff {
  id: string;
  name: string;
  email: string;
  phone: string;
  telegram: boolean;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER';
  active: boolean;
}
const CAN = { MANAGER: 'buyurtmalar va mijozlar', ADMIN: 'buyurtmalar, katalog, sayt va konstruktor', SUPER_ADMIN: 'hammasi va xodimlar' } as const;

export function StaffManager({ staff, me }: { staff: Staff[]; me: string }) {
  const [editing, setEditing] = useState<Staff | null>(null);
  const blank: Staff = { id: '', name: '', email: '', phone: '', telegram: false, role: 'MANAGER', active: true };
  return (
    <>
      <Head title="Xodimlar" lead="Hamma saytdagi umumiy kirish oynasidan kiradi. Telefoni yozilgan xodim Telegram orqali ham kira oladi."><button type="button" onClick={() => setEditing(blank)} className="btn btn-solid btn-sm"><Plus size={16} />Xodim qo‘shish</button></Head>
      <Table head={['Xodim', 'Telefon', 'Roli', 'Holati', '']}>
        {staff.map((s) => <tr key={s.id}><td>{s.name}{s.id === me && <span className="text-muted"> (siz)</span>}<span className="block text-xs text-muted">{s.email}</span></td><td className="tabular-nums">{s.phone ? formatPhone(s.phone) : '—'}{s.telegram && <span className="block text-xs text-success">Telegram ulangan</span>}</td><td>{ROLE[s.role]}<span className="block text-xs text-muted">{CAN[s.role]}</span></td><td>{s.active ? 'Faol' : <span className="text-danger">O‘chirilgan</span>}</td><td className="text-right"><button type="button" onClick={() => setEditing(s)} className="link-line font-semibold">Tahrirlash</button></td></tr>)}
      </Table>
      <Dialog open={editing !== null} onClose={() => setEditing(null)} side="right" title={editing?.id ? editing.name : 'Yangi xodim'}>{editing && <Form item={editing} self={editing.id === me} onDone={() => setEditing(null)} />}</Dialog>
    </>
  );
}

function Form({ item, self, onDone }: { item: Staff; self: boolean; onDone: () => void }) {
  const [value, setValue] = useState({ ...item, password: '' });
  const { save, busy, errors } = useSave();
  const set = (patch: Partial<typeof value>) => setValue({ ...value, ...patch });
  return (
    <form
      className="grid gap-5 overflow-y-auto p-5 md:p-6"
      onSubmit={async (event) => {
        event.preventDefault();
        const { id, name, email, role, active, password } = value;
        const phone = value.phone.replace(/\D/g, '').length > 3 ? value.phone : '';
        if (await save(`/api/admin/staff${id ? `/${id}` : ''}`, id ? 'PATCH' : 'POST', id ? { name, phone, role, active, password } : { name, email, phone, role, password })) onDone();
      }}
    >
      <Field label="Ism" error={errors.name}>{(props) => <input {...props} className="field" value={value.name} onChange={(event) => set({ name: event.target.value })} />}</Field>
      {!item.id && <Field label="Email" error={errors.email}>{(props) => <input {...props} type="email" autoComplete="off" className="field" value={value.email} onChange={(event) => set({ email: event.target.value })} />}</Field>}
      <Field label="Telefon (ixtiyoriy)" hint="Telegram orqali kirish uchun" error={errors.phone}>{(props) => <PhoneInput {...props} value={value.phone} onChange={(phone) => set({ phone })} />}</Field>
      <Field label="Roli" hint={CAN[value.role]}>{(props) => <select {...props} disabled={self} className="field" value={value.role} onChange={(event) => set({ role: event.target.value as Staff['role'] })}>{(['MANAGER', 'ADMIN', 'SUPER_ADMIN'] as const).map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}</select>}</Field>
      {self ? <p className="text-sm text-muted">O‘z login va parolingiz: <Link href="/admin/settings?tab=login" className="link-line font-semibold text-ink">Sozlamalar → Login va parol</Link></p> : <Field label={item.id ? 'Yangi parol (ixtiyoriy)' : 'Parol'} error={errors.password} hint="Kamida 10 belgi">{(props) => <input {...props} type="password" autoComplete="new-password" className="field" value={value.password} onChange={(event) => set({ password: event.target.value })} />}</Field>}
      {item.id && !self && <Check label="Panelga kira oladi" checked={value.active} onChange={(active) => set({ active })} />}
      <button type="submit" disabled={busy} className="btn btn-solid">{busy ? 'Saqlanmoqda' : 'Saqlash'}</button>
    </form>
  );
}
