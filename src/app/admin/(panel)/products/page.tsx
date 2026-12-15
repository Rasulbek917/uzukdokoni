import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Badge, Head, Pager, SearchForm, Table, Tabs } from '@/components/admin/bits';
import { ProductQuick } from '@/components/admin/product-quick';
import { PRODUCT_STATUS } from '@/lib/admin-labels';
import { pick } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';
import { productSearch } from '@/server/reports';

export const metadata: Metadata = { title: 'Mahsulotlar' };
const SIZE = 25;
const STATUSES = ['ACTIVE', 'DRAFT', 'ARCHIVED'] as const;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await staffPage('ADMIN');
  const { q, status = '', page: raw } = await searchParams;
  const page = Math.max(1, Number(raw) || 1);
  const chosen = STATUSES.find((s) => s === status);
  const where = { ...productSearch(q), ...(chosen && { status: chosen }) };
  const [products, total, groups] = await Promise.all([
    db.product.findMany({ where, orderBy: { updatedAt: 'desc' }, skip: (page - 1) * SIZE, take: SIZE, include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 }, collection: { select: { name: true } }, variants: { where: { active: true }, select: { inventory: { select: { quantity: true } } } }, _count: { select: { frames: true, models: true } } } }),
    db.product.count({ where }), db.product.groupBy({ by: ['status'], where: productSearch(q), _count: true }),
  ]);
  const params = { q, status };
  return (
    <>
      <Head title="Mahsulotlar"><Link href="/admin/products/new" className="btn btn-solid btn-sm"><Plus size={16} />Mahsulot qo‘shish</Link></Head>
      <SearchForm value={q} placeholder="Nomi yoki artikul" params={params} />
      <Tabs name="status" value={status} params={params} items={[['', 'Barchasi'], ...STATUSES.map((s) => [s, `${PRODUCT_STATUS[s]} ${groups.find((g) => g.status === s)?._count ?? 0}`] as [string, string])]} />
      <Table head={['Mahsulot', 'Narx', 'Ombor', '360° / 3D', 'Belgilar', 'Holat']} empty={!products.length && 'Mahsulot topilmadi'}>
        {products.map((p) => {
          const stock = p.variants.reduce((sum, v) => sum + (v.inventory?.quantity ?? 0), 0);
          return (
            <tr key={p.id}>
              <td><Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 hover:text-gold-dark"><span className="relative h-14 w-14 shrink-0 overflow-hidden bg-cream">{p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="56px" className="object-cover" />}</span><span><span className="block font-medium">{pick(p.name, 'uz')}</span><span className="text-xs text-muted">{p.sku}{p.collection && ` · ${p.collection.name}`}</span></span></Link></td>
              <td className="whitespace-nowrap tabular-nums">{formatPrice(p.minPrice)}{p.discountPct > 0 && <span className="block text-xs text-gold-dark">−{p.discountPct}%</span>}</td>
              <td className={stock ? 'tabular-nums' : 'text-danger'}>{stock ? `${stock} dona` : 'Tugagan'}<span className="block text-xs text-muted">{p.variants.length} variant</span></td>
              <td className="text-xs">{[p._count.frames > 0 && `${p._count.frames} kadr`, p._count.models > 0 && 'GLB'].filter(Boolean).join(', ') || <span className="text-muted">Yo‘q</span>}</td>
              <td><ProductQuick id={p.id} flags={{ isNew: p.isNew, isBestseller: p.isBestseller, isFeatured: p.isFeatured }} /></td>
              <td><Badge tone={p.status}>{PRODUCT_STATUS[p.status]}</Badge></td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pages={Math.ceil(total / SIZE)} params={params} />
    </>
  );
}
