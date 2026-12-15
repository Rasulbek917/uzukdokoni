import type { Metadata } from 'next';
import Link from 'next/link';
import { Head, Pager, SearchForm, Table, Tabs } from '@/components/admin/bits';
import { StockInput } from '@/components/admin/stock-input';
import { formatDate, pick } from '@/lib/locale';
import { formatDecimal } from '@/lib/money';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';
import { productSearch } from '@/server/reports';

export const metadata: Metadata = { title: 'Ombor' };
const SIZE = 40;
const REASON = { INITIAL: 'Boshlang‘ich', ADJUSTMENT: 'Tuzatish', SALE: 'Sotuv', RETURN: 'Qaytgan' } as const;

export default async function StockPage({ searchParams }: { searchParams: Promise<{ q?: string; low?: string; page?: string }> }) {
  await staffPage('ADMIN');
  const { q, low = '', page: raw } = await searchParams;
  const page = Math.max(1, Number(raw) || 1);
  const paging = { skip: (page - 1) * SIZE, take: SIZE };
  const product = { ...productSearch(q), status: { not: 'ARCHIVED' as const } };
  const tab = <Tabs name="low" value={low} params={{ q, low }} items={[['', 'Barcha variantlar'], ['1', 'Kam qolganlar'], ['history', 'Harakatlar']]} />;
  const label = (v: { metal: { name: unknown }; purity: { value: number }; size: { value: number } | null }) => `${pick(v.metal.name, 'uz')} · ${v.purity.value}${v.size ? ` · ${formatDecimal(v.size.value / 10, 'uz')}` : ''}`;
  const variant = { include: { product: { select: { id: true, name: true } }, metal: true, purity: true, size: true } } as const;
  if (low === 'history') {
    const where = { inventory: { variant: { product } } };
    const [rows, total] = await Promise.all([db.inventoryMovement.findMany({ where, orderBy: { createdAt: 'desc' }, ...paging, include: { order: { select: { id: true, number: true } }, inventory: { include: { variant } } } }), db.inventoryMovement.count({ where })]);
    return (
      <>
        <Head title="Ombor" /><SearchForm value={q} placeholder="Nomi yoki artikul" params={{ q, low }} />{tab}
        <Table head={['Sana', 'Variant', 'Sabab', 'O‘zgarish', 'Buyurtma']} empty={!rows.length && 'Harakat yo‘q'}>
          {rows.map((m) => <tr key={m.id}><td>{formatDate(m.createdAt, 'uz', true)}</td><td>{pick(m.inventory.variant.product.name, 'uz')}<span className="block text-xs text-muted">{label(m.inventory.variant)}</span></td><td>{REASON[m.reason]}</td><td className="tabular-nums">{m.delta > 0 ? `+${m.delta}` : `−${-m.delta}`}</td><td>{m.order && <Link href={`/admin/orders/${m.order.id}`} className="link-line tabular-nums">{m.order.number}</Link>}</td></tr>)}
        </Table>
        <Pager page={page} pages={Math.ceil(total / SIZE)} params={{ q, low }} />
      </>
    );
  }
  const where = { variant: { active: true, product }, ...(low === '1' && { quantity: { lte: db.inventory.fields.lowStock } }) };
  const [rows, total] = await Promise.all([db.inventory.findMany({ where, orderBy: [{ quantity: 'asc' }, { id: 'asc' }], ...paging, include: { variant } }), db.inventory.count({ where })]);
  return (
    <>
      <Head title="Ombor" lead="Sonni o‘zgartirib Enter bosing yoki katakdan chiqing: darhol saqlanadi." /><SearchForm value={q} placeholder="Nomi yoki artikul" params={{ q, low }} />{tab}
      <Table head={['Mahsulot', 'Variant', 'Artikul', 'Kam chegarasi', 'Omborda']} empty={!rows.length && 'Variant topilmadi'}>
        {rows.map((i) => <tr key={i.id}><td><Link href={`/admin/products/${i.variant.product.id}`} className="link-line font-medium">{pick(i.variant.product.name, 'uz')}</Link></td><td>{label(i.variant)}</td><td className="text-muted">{i.variant.sku}</td><td className="tabular-nums">{i.lowStock}</td><td><StockInput key={i.quantity} variantId={i.variantId} quantity={i.quantity} low={i.quantity <= i.lowStock} /></td></tr>)}
      </Table>
      <Pager page={page} pages={Math.ceil(total / SIZE)} params={{ q, low }} />
    </>
  );
}
