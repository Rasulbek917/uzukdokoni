import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Head, Pager, query, SearchForm, Table, Tabs } from '@/components/admin/bits';
import { PAY_STATUS, PAYMENT, STATUS } from '@/lib/admin-labels';
import { formatDate } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { ORDER_STATUSES } from '@/lib/order';
import { formatPhone } from '@/lib/phone';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';
import { orderWhere, type OrderFilter } from '@/server/reports';

export const metadata: Metadata = { title: 'Buyurtmalar' };
const SIZE = 25;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<OrderFilter & { page?: string }> }) {
  await staffPage('MANAGER');
  const { page: raw, ...filter } = await searchParams;
  const page = Math.max(1, Number(raw) || 1);
  const where = orderWhere(filter);
  const { status: _status, ...rest } = filter;
  const [orders, total, groups] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * SIZE, take: SIZE, include: { _count: { select: { items: true, customRings: true } } } }),
    db.order.count({ where }), db.order.groupBy({ by: ['status'], where: orderWhere(rest), _count: true }),
  ]);
  const count = (status: string) => groups.find((g) => g.status === status)?._count ?? 0;
  const params = { ...filter };
  return (
    <>
      <Head title="Buyurtmalar"><a href={`/api/admin/orders/export${query(params, {})}`} className="btn btn-line btn-sm">Excel yuklab olish</a></Head>
      <SearchForm value={filter.q} placeholder="Raqam, ism yoki telefon" params={params}>
        <select name="payment" defaultValue={filter.payment ?? ''} aria-label="To‘lov holati" className="field w-auto"><option value="">Har qanday to‘lov</option><option value="PAID">To‘langan</option><option value="PENDING">To‘lanmagan</option><option value="REFUNDED">Qaytarilgan</option></select>
      </SearchForm>
      <Tabs name="status" value={filter.status ?? ''} params={params} items={[['', 'Barchasi'], ...ORDER_STATUSES.map((s) => [s, `${STATUS[s]}${count(s) ? ` ${count(s)}` : ''}`] as [string, string])]} />
      <Table head={['Raqam', 'Mijoz', 'Mahsulot', 'To‘lov', 'Holat', <span key="t" className="block text-right">Jami</span>]} empty={!orders.length && 'Buyurtma topilmadi'}>
        {orders.map((o) => (
          <tr key={o.id} className="relative transition-colors duration-150 hover:bg-cream">
            <td><Link href={`/admin/orders/${o.id}`} className="font-medium tabular-nums after:absolute after:inset-0">{o.number}</Link><span className="block text-xs text-muted">{formatDate(o.createdAt, 'uz', true)}</span></td>
            <td>{o.customerName}<span className="block text-xs text-muted tabular-nums">{formatPhone(o.phone)}</span></td>
            <td>{o._count.items + o._count.customRings} ta{o._count.customRings > 0 && <span className="block text-xs text-gold-dark">maxsus uzuk</span>}{o.oneClick && <span className="block text-xs text-muted">bir bosishda</span>}</td>
            <td>{PAYMENT[o.paymentMethod]}<span className="block"><Badge tone={o.paymentStatus}>{PAY_STATUS[o.paymentStatus]}</Badge></span></td>
            <td><Badge tone={o.status}>{STATUS[o.status]}</Badge></td>
            <td className="text-right font-medium whitespace-nowrap tabular-nums">{formatPrice(o.total)}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pages={Math.ceil(total / SIZE)} params={params} />
    </>
  );
}
