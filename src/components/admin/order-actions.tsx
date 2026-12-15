'use client';
import { useState } from 'react';
import { PRODUCTION, STATUS } from '@/lib/admin-labels';
import { NEXT_STATUS, PRODUCTION_STATUSES, type OrderStatusId } from '@/lib/order';
import { Confirm } from './inputs';
import { useSave } from './use-save';

export function OrderActions({ id, status, payment, paymentStatus }: { id: string; status: OrderStatusId; payment: string; paymentStatus: string }) {
  const { save, busy } = useSave();
  const [note, setNote] = useState('');
  const url = `/api/admin/orders/${id}`;
  const to = async (next: OrderStatusId) => { if (await save(url, 'PATCH', { action: 'status', status: next, note }, `Holat: ${STATUS[next]}`)) setNote(''); };
  const next = NEXT_STATUS[status].filter((s) => s !== 'CANCELLED');
  return (
    <div>
      {NEXT_STATUS[status].length > 0 ? (
        <>
          <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Izoh (tarixda qoladi)" aria-label="Izoh" className="field max-w-lg" />
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
            {next.map((s, index) => <button key={s} type="button" disabled={busy} onClick={() => void to(s)} className={index ? 'btn btn-line btn-sm' : 'btn btn-solid btn-sm'}>{STATUS[s]}</button>)}
            {NEXT_STATUS[status].includes('CANCELLED') && <Confirm label="Bekor qilish" question="Buyurtma bekor qilinsinmi? Mahsulot omborga qaytadi." yes="Ha, bekor qilish" busy={busy} onYes={() => void to('CANCELLED')} />}
          </div>
        </>
      ) : <p className="text-sm text-muted">Buyurtma yakunlangan.</p>}
      {payment === 'CASH' && paymentStatus === 'PENDING' && status !== 'CANCELLED' && <div className="mt-5"><Confirm label="Naqd pul olindi" className="btn btn-line btn-sm" question="Pul to‘liq olindimi?" yes="Ha, olindi" busy={busy} onYes={() => void save(url, 'PATCH', { action: 'cashPaid' }, 'To‘lov belgilandi')} /></div>}
      {paymentStatus === 'PAID' && status === 'CANCELLED' && <div className="mt-5"><Confirm label="Pul qaytarildi deb belgilash" className="btn btn-line btn-sm" question="Pul mijozga qaytarilganmi? Bu belgi pulni o‘zi qaytarmaydi." yes="Ha, qaytarildi" busy={busy} onYes={() => void save(url, 'PATCH', { action: 'refunded' }, 'Belgilandi')} /></div>}
      {payment !== 'CASH' && paymentStatus === 'PENDING' && <p className="mt-4 text-sm text-muted">Onlayn to‘lovni faqat to‘lov tizimi tasdiqlaydi.</p>}
    </div>
  );
}

export function OrderNote({ id, note }: { id: string; note: string }) {
  const { save, busy } = useSave();
  const [text, setText] = useState(note);
  return (
    <form onSubmit={(event) => { event.preventDefault(); void save(`/api/admin/orders/${id}`, 'PATCH', { action: 'note', managerNote: text }); }}>
      <textarea value={text} onChange={(event) => setText(event.target.value)} rows={3} maxLength={2000} aria-label="Menejer izohi" placeholder="Faqat xodimlar ko‘radi" className="field resize-y" />
      {text !== note && <button type="submit" disabled={busy} className="btn btn-solid btn-sm mt-2">Saqlash</button>}
    </form>
  );
}

export function ProductionForm({ orderId, customId, production, note }: { orderId: string; customId: string; production: keyof typeof PRODUCTION; note: string }) {
  const { save, busy } = useSave();
  const [value, setValue] = useState(production);
  const [text, setText] = useState(note);
  return (
    <form className="mt-5 grid gap-3" onSubmit={(event) => { event.preventDefault(); void save(`/api/admin/orders/${orderId}`, 'PATCH', { action: 'production', customId, production: value, managerNote: text }); }}>
      <label className="grid gap-1.5 text-sm text-muted">Ishlab chiqarish bosqichi<select value={value} onChange={(event) => setValue(event.target.value as typeof value)} className="field text-ink">{PRODUCTION_STATUSES.map((s) => <option key={s} value={s}>{PRODUCTION[s]}</option>)}</select></label>
      <textarea value={text} onChange={(event) => setText(event.target.value)} rows={2} maxLength={1000} aria-label="Usta uchun izoh" placeholder="Usta uchun izoh" className="field resize-y" />
      <button type="submit" disabled={busy || (value === production && text === note)} className="btn btn-solid btn-sm w-fit">Saqlash</button>
    </form>
  );
}
