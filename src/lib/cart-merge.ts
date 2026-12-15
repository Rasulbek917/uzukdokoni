import type { CartItemInput } from './order';

export const itemKey = (item: CartItemInput) => ('variantId' in item ? item.variantId : item.designCode);

/** Ikki savatni birlashtiradi: takroriy mahsulotda kattaroq miqdor qoladi. */
export function mergeItems(server: CartItemInput[], local: CartItemInput[]): CartItemInput[] {
  const merged = new Map(server.map((item) => [itemKey(item), item]));
  for (const item of local) {
    const found = merged.get(itemKey(item));
    const both = found && 'variantId' in found && 'variantId' in item;
    merged.set(itemKey(item), both ? { ...found, quantity: Math.max(found.quantity, item.quantity) } : item);
  }
  return [...merged.values()];
}
