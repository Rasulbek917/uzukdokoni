'use client';
import { useSave } from './use-save';

export function ReviewActions({ id, status }: { id: string; status: string }) {
  const { save, busy } = useSave();
  return (
    <div className="flex items-start gap-2">
      {status !== 'APPROVED' && <button type="button" disabled={busy} onClick={() => void save(`/api/admin/reviews/${id}`, 'PATCH', { status: 'APPROVED' }, 'Tasdiqlandi')} className="btn btn-solid btn-sm">Tasdiqlash</button>}
      {status !== 'REJECTED' && <button type="button" disabled={busy} onClick={() => void save(`/api/admin/reviews/${id}`, 'PATCH', { status: 'REJECTED' }, 'Rad etildi')} className="btn btn-line btn-sm">Rad etish</button>}
    </div>
  );
}
