'use client';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { NumberInput } from './inputs';
import { useSave } from './use-save';

export function StockInput({ variantId, quantity, low }: { variantId: string; quantity: number; low: boolean }) {
  const [value, setValue] = useState<number | null>(quantity);
  const { save, busy } = useSave();
  const commit = () => {
    if (value === null) setValue(quantity);
    else if (value !== quantity && !busy) void save('/api/admin/stock', 'PATCH', { variantId, quantity: value, quantityWas: quantity }).then((ok) => !ok && setValue(quantity));
  };
  return <form onSubmit={(event) => { event.preventDefault(); commit(); }} onBlur={commit}><NumberInput aria-label="Omborda" value={value} onChange={setValue} className={cn('min-h-10! w-24! py-1!', low && 'border-danger!')} /></form>;
}
