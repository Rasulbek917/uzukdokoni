import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { ORDER_STATUSES, type OrderStatusId } from '@/lib/order';
import { normalizeText } from '@/lib/search-text';

const OFFSET = 5 * 3600_000; // Toshkent, yozgi vaqtsiz
const DAY = 86_400_000;
export const dayKey = (date: Date) => new Date(date.getTime() + OFFSET).toISOString().slice(0, 10);
export const dayStart = (key: string) => new Date(Date.parse(`${key}T00:00:00Z`) - OFFSET);
export const today = () => dayKey(new Date());
export const shift = (key: string, days: number) => new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

/** Sotuv deb faqat puli kelgan yoki topshirilgan buyurtma hisoblanadi. */
export const SOLD = { status: { not: 'CANCELLED' }, OR: [{ paymentStatus: 'PAID' }, { status: 'DELIVERED' }] } satisfies Prisma.OrderWhereInput;

export interface Period {
  from: string;
  to: string;
}
const KEY = /^\d{4}-\d{2}-\d{2}$/;
const valid = (value: string | undefined) => (value && KEY.test(value) && !Number.isNaN(Date.parse(value)) ? value : undefined);
export function parsePeriod(from?: string, to?: string, days = 30): Period {
  const end = valid(to) ?? today();
  const start = valid(from) ?? shift(end, 1 - days);
  return start <= end ? { from: start < shift(end, -730) ? shift(end, -730) : start, to: end } : { from: end, to: start };
}
export const within = ({ from, to }: Period) => ({ gte: dayStart(from), lt: dayStart(shift(to, 1)) });

export interface OrderFilter {
  q?: string;
  status?: string;
  payment?: string;
  custom?: string;
  from?: string;
  to?: string;
}
export function orderWhere({ q, status, payment, custom, from, to }: OrderFilter): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  const text = q?.trim().slice(0, 60);
  if (text) {
    const digits = text.replace(/\D/g, '');
    where.OR = [{ number: { contains: text, mode: 'insensitive' } }, { customerName: { contains: text, mode: 'insensitive' } }, ...(digits.length > 2 ? [{ phone: { contains: digits } }] : [])];
  }
  if (ORDER_STATUSES.includes(status as OrderStatusId)) where.status = status as OrderStatusId;
  if (payment === 'PAID' || payment === 'PENDING' || payment === 'REFUNDED') where.paymentStatus = payment;
  if (custom === '1') where.customRings = { some: {} };
  if (valid(from) || valid(to)) where.createdAt = { ...(valid(from) && { gte: dayStart(from!) }), ...(valid(to) && { lt: dayStart(shift(to!, 1)) }) };
  return where;
}

export const productSearch = (q: string | undefined): Prisma.ProductWhereInput =>
  q?.trim() ? { AND: normalizeText(q.slice(0, 80)).split(' ').filter(Boolean).map((word) => ({ OR: [{ searchText: { contains: word } }, { sku: { contains: word, mode: 'insensitive' as const } }] })) } : {};
