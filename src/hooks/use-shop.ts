'use client';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useSyncExternalStore } from 'react';
import { api, ClientError } from '@/lib/api';
import type { Locale } from '@/lib/locale';
import type { CartQuote } from '@/lib/types';
import { useShop, useUi } from '@/store/shop';

/** localStorage o'qilgandan keyin true: serverdagi HTML bilan farq qilmasligi uchun */
export const useHydrated = () =>
  useSyncExternalStore(
    (notify) => useShop.persist.onFinishHydration(notify),
    () => useShop.persist.hasHydrated(),
    () => false,
  );

export interface Me {
  user: { id: string; name: string | null; phone: string | null; email: string | null; staff: boolean; onboarded: boolean } | null;
  unread?: number;
}
export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/api/me'), staleTime: 60_000 });

export function useCartQuote(enabled = true) {
  const locale = useLocale() as Locale;
  const hydrated = useHydrated();
  const items = useShop((s) => s.items);
  const coupon = useShop((s) => s.coupon);
  return useQuery({
    queryKey: ['quote', locale, items, coupon],
    queryFn: ({ signal }) => api<CartQuote>('/api/cart/quote', { json: { items, coupon, locale }, signal }),
    enabled: enabled && hydrated && items.length > 0,
    placeholderData: (previous) => previous,
    staleTime: 20_000,
  });
}

export function useErrorText() {
  const t = useTranslations('errors');
  return useCallback(
    (error: unknown) => {
      const code = error instanceof ClientError ? error.code : 'server';
      return t.has(code as 'server') ? t(code as 'server', { price: '' }) : t('server');
    },
    [t],
  );
}

export function useToastError() {
  const text = useErrorText();
  const toast = useUi((s) => s.toast);
  return useCallback((error: unknown) => toast(text(error), 'error'), [text, toast]);
}
