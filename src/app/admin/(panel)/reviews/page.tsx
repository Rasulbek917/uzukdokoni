import type { Metadata } from 'next';
import Link from 'next/link';
import { Head, Pager, Tabs } from '@/components/admin/bits';
import { ReviewActions } from '@/components/admin/review-actions';
import { formatDate, pick } from '@/lib/locale';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';

export const metadata: Metadata = { title: 'Sharhlar' };
const SIZE = 20;

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await staffPage('ADMIN');
  const { status: raw, page: rawPage } = await searchParams;
  const status = raw === 'APPROVED' || raw === 'REJECTED' ? raw : 'PENDING';
  const page = Math.max(1, Number(rawPage) || 1);
  const [reviews, total] = await Promise.all([db.review.findMany({ where: { status }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * SIZE, take: SIZE, include: { product: { select: { slug: true, name: true } }, user: { select: { name: true } } } }), db.review.count({ where: { status } })]);
  return (
    <>
      <Head title="Sharhlar" lead="Faqat uzukni olgan mijoz sharh yozadi. Tasdiqlangach saytda chiqadi va bahoga qo‘shiladi." />
      <Tabs name="status" value={status} params={{ status }} items={[['PENDING', 'Kutmoqda'], ['APPROVED', 'Tasdiqlangan'], ['REJECTED', 'Rad etilgan']]} />
      {!reviews.length && <p className="py-12 text-center text-muted">Sharh yo‘q</p>}
      <ul>{reviews.map((r) => <li key={r.id} className="grid gap-x-8 gap-y-3 border-b border-line py-5 md:grid-cols-[1fr_auto]"><div><p className="text-sm text-muted"><span className="font-semibold text-ink">{r.rating} / 5</span> · {r.user.name ?? 'Mijoz'} · {formatDate(r.createdAt)} · <Link href={`/product/${r.product.slug}`} target="_blank" className="link-line">{pick(r.product.name, 'uz')}</Link></p><p className="mt-2 max-w-[75ch]">{r.text}</p></div><ReviewActions id={r.id} status={r.status} /></li>)}</ul>
      <Pager page={page} pages={Math.ceil(total / SIZE)} params={{ status }} />
    </>
  );
}
