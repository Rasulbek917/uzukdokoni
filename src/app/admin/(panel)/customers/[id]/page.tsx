import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, Head, Panel, Table } from '@/components/admin/bits';
import { IdentityView } from '@/components/admin/identity-view';
import { Facts } from '@/components/admin/stats';
import { PAY_STATUS, STATUS } from '@/lib/admin-labels';
import { formatDate } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { formatPhone } from '@/lib/phone';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';
import { readIdentity } from '@/server/identity';
import { regionName } from '@/server/order-view';
import { SOLD } from '@/server/reports';

export const metadata: Metadata = { title: 'Mijoz' };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await staffPage('MANAGER');
  const { id } = await params;
  const user = await db.user.findFirst({
    where: { id, role: 'CUSTOMER' },
    select: {
      name: true, phone: true, email: true, createdAt: true, telegramId: true, telegramUsername: true, addresses: true,
      orders: { orderBy: { createdAt: 'desc' }, take: 30, select: { id: true, number: true, createdAt: true, status: true, paymentStatus: true, total: true } },
      _count: { select: { orders: true, designs: true, reviews: true } },
    },
  });
  if (!user) notFound();
  const [identity, sales] = await Promise.all([readIdentity(id), db.order.aggregate({ where: { ...SOLD, userId: id }, _sum: { total: true }, _count: true })]);
  const spent = Number(sales._sum.total ?? 0);
  return (
    <>
      <Head title={user.name || 'Ism kiritilmagan'} lead={`${formatDate(user.createdAt)} kuni ro‘yxatdan o‘tgan`} back={['/admin/customers', 'Mijozlar']}>
        {user.phone && <a href={`tel:${user.phone}`} className="btn btn-line btn-sm">Qo‘ng‘iroq qilish</a>}
        {user.telegramUsername && <a href={`https://t.me/${user.telegramUsername}`} target="_blank" rel="noreferrer" className="btn btn-solid btn-sm">Telegramda yozish</a>}
      </Head>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.9fr)_minmax(320px,1fr)]">
        <section className="min-w-0">
          <h2 className="mb-4 text-[1.625rem]">Buyurtmalar</h2>
          <Table head={['Raqam', 'Sana', 'Holat', 'To‘lov', 'Jami']} empty={!user.orders.length && 'Bu mijoz hali buyurtma bermagan'}>
            {user.orders.map((order) => (
              <tr key={order.id} className="relative transition-colors duration-150 hover:bg-cream">
                <td><Link href={`/admin/orders/${order.id}`} className="font-medium tabular-nums after:absolute after:inset-0">{order.number}</Link></td>
                <td>{formatDate(order.createdAt, 'uz', true)}</td>
                <td><Badge tone={order.status}>{STATUS[order.status]}</Badge></td>
                <td><Badge tone={order.paymentStatus}>{PAY_STATUS[order.paymentStatus]}</Badge></td>
                <td className="font-medium whitespace-nowrap tabular-nums">{formatPrice(order.total)}</td>
              </tr>
            ))}
          </Table>
          {user._count.orders > user.orders.length && <p className="mt-3 text-sm text-muted">So‘nggi {user.orders.length} ta ko‘rsatilgan, jami {user._count.orders} ta.</p>}
        </section>
        <div className="grid gap-6">
          <Panel title="Xaridlar">
            <Facts rows={[['Jami summa', formatPrice(spent)], ['Sotuvlar', `${sales._count} ta`], ['O‘rtacha chek', formatPrice(sales._count ? Math.round(spent / sales._count) : 0)], ['Saqlangan dizaynlar', `${user._count.designs} ta`], ['Sharhlar', `${user._count.reviews} ta`]]} />
          </Panel>
          <Panel title="Aloqa">
            <Facts rows={[['Telefon', user.phone ? formatPhone(user.phone) : 'Kiritilmagan'], ['Telegram', user.telegramUsername ? `@${user.telegramUsername}` : user.telegramId ? 'Ulangan' : 'Ulanmagan'], ['Email', user.email ?? 'Kiritilmagan']]} />
            {user.addresses.length > 0 && <ul className="mt-4 grid gap-2 border-t border-line pt-4 text-sm">{user.addresses.map((address) => <li key={address.id}>{[regionName(address.region, 'uz'), address.district, address.street].filter(Boolean).join(', ')}</li>)}</ul>}
          </Panel>
          <Panel title="Pasport ma’lumotlari">
            {!identity && <p className="text-sm text-muted">Mijoz hali kiritmagan.</p>}
            {identity === 'locked' && <p className="text-sm text-danger">Yozuv bor, lekin hozirgi shifr kaliti bilan ochilmaydi. PII_KEY almashtirilmaganini tekshiring.</p>}
            {identity && identity !== 'locked' && <IdentityView userId={id} masked={identity.masked} full={staff.role !== 'MANAGER'} />}
          </Panel>
        </div>
      </div>
    </>
  );
}
