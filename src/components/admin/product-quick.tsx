'use client';
import { cn } from '@/lib/cn';
import { useSave } from './use-save';

const FLAGS = { isNew: 'Yangi', isBestseller: 'Xit', isFeatured: 'Tavsiya' } as const;

export function ProductQuick({ id, flags }: { id: string; flags: Record<keyof typeof FLAGS, boolean> }) {
  const { save, busy } = useSave();
  return (
    <div className="flex gap-1">
      {(Object.keys(FLAGS) as (keyof typeof FLAGS)[]).map((key) => <button key={key} type="button" disabled={busy} aria-pressed={flags[key]} onClick={() => void save(`/api/admin/products/${id}`, 'PATCH', { [key]: !flags[key] })} className={cn('min-h-9 border px-2 text-xs transition-colors duration-200', flags[key] ? 'border-gold-dark text-gold-dark' : 'border-transparent text-muted hover:border-line-strong')}>{FLAGS[key]}</button>)}
    </div>
  );
}
