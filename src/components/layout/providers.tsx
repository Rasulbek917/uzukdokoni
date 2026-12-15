'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useHydrated, useMe } from '@/hooks/use-shop';
import { api } from '@/lib/api';
import { mergeItems } from '@/lib/cart-merge';
import type { CartItemInput } from '@/lib/order';
import { useShop } from '@/store/shop';

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } }));
  useEffect(() => void useShop.persist.rehydrate(), []);
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <AccountSync />
        {children}
      </MotionConfig>
    </QueryClientProvider>
  );
}

/** Kabinetga kirilganda mehmon savati va sevimlilari serverdagisiga qo'shiladi, keyin ikkalasi bir xil yuradi. */
function AccountSync() {
  const hydrated = useHydrated();
  const { data, isSuccess } = useMe();
  const userId = data?.user?.id ?? null;
  const ready = useRef<string | null>(null);

  useEffect(() => {
    if (!hydrated || !isSuccess) return;
    if (!userId) {
      ready.current = null;
      if (useShop.getState().syncedFor) useShop.setState({ syncedFor: null });
      return;
    }
    if (ready.current === userId) return;
    let cancelled = false;
    void (async () => {
      try {
        const [cart, wishlist] = await Promise.all([api<CartItemInput[]>('/api/cart'), api<string[]>('/api/wishlist')]);
        if (cancelled) return;
        const local = useShop.getState();
        const known = local.syncedFor === userId;
        const items = known ? cart : mergeItems(cart, local.items);
        const ids = known ? wishlist : [...new Set([...local.wishlist, ...wishlist])];
        useShop.setState({ items, wishlist: ids, syncedFor: userId });
        ready.current = userId;
        if (!known) await Promise.all([api('/api/cart', { method: 'PUT', json: { items } }), api('/api/wishlist', { method: 'PUT', json: { ids } })]);
      } catch {
        // Aloqa bo'lmasa, mahalliy ro'yxat ishlayveradi; keyingi ochilishda qayta urinadi
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, isSuccess, userId]);

  useEffect(() => {
    const timers: Record<string, ReturnType<typeof setTimeout>> = {};
    const later = (key: string, run: () => Promise<unknown>) => {
      clearTimeout(timers[key]);
      timers[key] = setTimeout(() => void run().catch(() => undefined), 500);
    };
    const stop = useShop.subscribe((state, previous) => {
      if (!ready.current || state.syncedFor !== ready.current) return;
      if (state.items !== previous.items) later('cart', () => api('/api/cart', { method: 'PUT', json: { items: useShop.getState().items } }));
      if (state.wishlist !== previous.wishlist) later('wish', () => api('/api/wishlist', { method: 'PUT', json: { ids: useShop.getState().wishlist } }));
    });
    return () => {
      stop();
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);
  return null;
}
