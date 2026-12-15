import type { Metadata } from 'next';
import Link from 'next/link';
import { Head, Pager, SearchForm, Table } from '@/components/admin/bits';
import type { Prisma } from '@/generated/prisma/client';
import { formatDate } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { formatPhone } from '@/lib/phone';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';
import { SOLD } from '@/server/reports';

export const metadata: Metadata = { title: 'Mijozlar' };
const SIZE = 30;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await staffPage('MANAGER');
  const { q, page: raw } = await searchParams;
  const page = Math.max(1, Number(raw) || 1);
  const text = q?.trim().slice(0, 60);
  const digits = text?.replace(/\D/g, '') ?? '';
  const where: Prisma.UserWhereInput = { role: 'CUSTOMER', ...(text && { OR: [{ name: { contains: text, mode: 'insensitive' } }, { email: { contains: text, mode: 'insensitive' } }, ...(digits.length > 2 ? [{ phone: { contains: digits } }] : [])] }) };
  const [users, total] = await Promise.all([
    db.user.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * SIZE, take: SIZE, select: { id: true, name: true, phone: true, email: true, createdAt: true, telegramId: true, telegramUsername: true, identity: { select: { userId: true } }, _count: { select: { orders: true } } } }), db.user.count({ where }),
  ]);
  const sums = await db.order.groupBy({ by: ['userId'], where: { ...SOLD, userId: { in: users.map((u) => u.id) } }, _sum: { total: true } });
  return (
    <>
      <Head title="Mijozlar" lead={`Ro‘yxatdan o‘tgan: ${total}. Mehmon bo‘lib buyurtma berganlar «Buyurtmalar»da.`} />
      <SearchForm value={q} placeholder="Ism, telefon yoki email" params={{ q }} />
      <Table head={['Mijoz', 'Telegram', 'Pasport', 'Buyurtmalar', 'Xaridlar summasi', 'Qo‘shilgan']} empty={!users.length && 'Mijoz topilmadi'}>
        {users.map((u) => (
          <tr key={u.id} className="relative transition-colors duration-150 hover:bg-cream">
            <td><Link href={`/admin/customers/${u.id}`} className="font-medium after:absolute after:inset-0">{u.name || 'Ism kiritilmagan'}</Link><span className="block text-xs text-muted tabular-nums">{u.phone ? formatPhone(u.phone) : u.email}</span></td>
            <td>{u.telegramUsername ? `@${u.telegramUsername}` : u.telegramId ? 'Ulangan' : <span className="text-muted">Ulanmagan</span>}</td>
            <td>{u.identity ? <span className="text-success">Kiritilgan</span> : <span className="text-muted">Yo‘q</span>}</td>
            <td className="tabular-nums">{u._count.orders}</td>
            <td className="font-medium tabular-nums">{formatPrice(sums.find((s) => s.userId === u.id)?._sum.total ?? 0)}</td>
            <td>{formatDate(u.createdAt)}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pages={Math.ceil(total / SIZE)} params={{ q }} />
    </>
  );
}
