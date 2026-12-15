import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { itemKey } from '@/lib/cart-merge';
import { MAX_QUANTITY, type CartItemInput } from '@/lib/order';

interface Shop {
  items: CartItemInput[];
  coupon: string | null;
  wishlist: string[];
  recent: string[];
  searches: string[];
  /** Qaysi hisob bilan birlashtirilgan: shu hisobda serverdagi ro'yxat asosiy */
  syncedFor: string | null;
  add: (item: CartItemInput) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  setItems: (items: CartItemInput[]) => void;
  setCoupon: (coupon: string | null) => void;
  toggleWish: (id: string) => boolean;
  view: (id: string) => void;
  search: (text: string | null) => void;
  clearCart: () => void;
}

/** Mehmon savati va sevimlilari brauzerda saqlanadi; kabinetga kirilganda AccountSync server bilan birlashtiradi. */
export const useShop = create<Shop>()(
  persist(
    (set, get) => ({
      items: [],
      coupon: null,
      wishlist: [],
      recent: [],
      searches: [],
      syncedFor: null,
      add: (item) =>
        set(({ items }) => {
          const key = itemKey(item);
          const found = items.find((row) => itemKey(row) === key);
          if (!found) return { items: [...items, item] };
          if (!('variantId' in found)) return { items };
          const quantity = Math.min(MAX_QUANTITY, found.quantity + item.quantity);
          return { items: items.map((row) => (row === found ? { ...found, quantity } : row)) };
        }),
      setQuantity: (key, quantity) =>
        set(({ items }) => ({
          items: items.map((row) =>
            itemKey(row) === key && 'variantId' in row ? { ...row, quantity: Math.min(MAX_QUANTITY, Math.max(1, quantity)) } : row,
          ),
        })),
      remove: (key) => set(({ items }) => ({ items: items.filter((row) => itemKey(row) !== key) })),
      setItems: (items) => set({ items }),
      setCoupon: (coupon) => set({ coupon }),
      toggleWish: (id) => {
        const has = get().wishlist.includes(id);
        set(({ wishlist }) => ({ wishlist: has ? wishlist.filter((row) => row !== id) : [id, ...wishlist].slice(0, 200) }));
        return !has;
      },
      view: (id) => set(({ recent }) => ({ recent: [id, ...recent.filter((row) => row !== id)].slice(0, 12) })),
      search: (text) =>
        set(({ searches }) => ({ searches: text ? [text, ...searches.filter((row) => row !== text)].slice(0, 6) : [] })),
      clearCart: () => set({ items: [], coupon: null }),
    }),
    {
      name: 'royal-shop', version: 1, storage: createJSONStorage(() => localStorage), skipHydration: true,
      // Buzilib saqlangan ro'yxat (masalan, null) sahifani yiqitmasligi uchun tashlab yuboriladi
      merge: (saved, current) => {
        const next = { ...current, ...(saved as Partial<Shop>) };
        for (const key of ['items', 'wishlist', 'recent', 'searches'] as const) if (!Array.isArray(next[key])) Object.assign(next, { [key]: [] });
        return next;
      },
    },
  ),
);

interface Ui {
  cart: boolean;
  search: boolean;
  menu: boolean;
  quickView: string | null;
  toasts: { id: number; text: string; tone: 'ok' | 'error' }[];
  open: (panel: 'cart' | 'search' | 'menu') => void;
  close: () => void;
  showQuickView: (slug: string | null) => void;
  toast: (text: string, tone?: 'ok' | 'error') => void;
  dismiss: (id: number) => void;
}
let toastId = 0;

export const useUi = create<Ui>((set) => ({
  cart: false,
  search: false,
  menu: false,
  quickView: null,
  toasts: [],
  open: (panel) => set({ cart: false, search: false, menu: false, quickView: null, [panel]: true }),
  close: () => set({ cart: false, search: false, menu: false }),
  showQuickView: (quickView) => set({ quickView }),
  toast: (text, tone = 'ok') => {
    const id = ++toastId;
    set(({ toasts }) => ({ toasts: [...toasts.slice(-2), { id, text, tone }] }));
    setTimeout(() => set(({ toasts }) => ({ toasts: toasts.filter((row) => row.id !== id) })), 4200);
  },
  dismiss: (id) => set(({ toasts }) => ({ toasts: toasts.filter((row) => row.id !== id) })),
}));
