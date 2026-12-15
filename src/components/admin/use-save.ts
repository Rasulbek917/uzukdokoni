'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useToastError } from '@/hooks/use-shop';
import { api } from '@/lib/api';
import { useUi } from '@/store/shop';
import { fieldErrors } from './inputs';

/** So'rov yuboradi, xabar chiqaradi, sahifadagi ma'lumotni yangilaydi. Muvaffaqiyatsiz bo'lsa `null`. */
export function useSave() {
  const router = useRouter();
  const toast = useUi((s) => s.toast);
  const toastError = useToastError();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = async <T = unknown>(url: string, method: string, json?: unknown, message = 'Saqlandi'): Promise<T | null> => {
    setBusy(true);
    setErrors({});
    try {
      const result = await api<T>(url, { method, ...(json !== undefined && { json }) });
      toast(message);
      router.refresh();
      return result;
    } catch (error) {
      setErrors(fieldErrors(error));
      toastError(error);
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { save, busy, errors, clear: () => setErrors({}) };
}
