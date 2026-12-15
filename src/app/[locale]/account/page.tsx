import { getLocale, getTranslations } from 'next-intl/server';
import Image from 'next/image';
import { Empty } from '@/components/ui/bits';
import { Link } from '@/i18n/routing';
import { formatDate, type Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { db } from '@/server/db';
import { currentUser } from '@/server/session';

export default async function OrdersPage() {
  const [user, t, orderT, cart, locale] = await Promise.all([currentUser(), getTranslations('account'), getTranslations('order'), getTranslations('cart'), getLocale() as Promise<Locale>]);
  if (!user) return null;
  const orders = await db.order.findMany({
    where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 50,
    include: { items: { select: { id: true, image: true, quantity: true } }, customRings: { include: { configuration: { select: { previewUrl: true, ringModel: { select: { image: true } } } } } } },
  });
  if (!orders.length) return <Empty title={t('noOrders')}><Link href="/catalog" className="btn btn-solid">{cart('toCatalog')}</Link></Empty>;
  return (
    <ul className="border-t border-line">
      {orders.map((order) => {
        const images = [...order.items.map((i) => i.image), ...order.customRings.map((r) => r.configuration.previewUrl ?? r.configuration.ringModel.image)].filter((i) => i !== null);
        const count = order.items.reduce((sum, i) => sum + i.quantity, 0) + order.customRings.length;
        return (
          <li key={order.id} className="border-b border-line">
            <Link href={`/order/${order.accessToken}`} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto_11rem]">
              <div>
                <p className="font-medium tabular-nums"><span className="link-line">{order.number}</span></p>
                <p className="mt-1 text-sm text-muted">{formatDate(order.createdAt, locale)}, {t('items', { count })}</p>
              </div>
              <div className="flex gap-2 max-sm:order-3 max-sm:col-span-2">
                {images.slice(0, 4).map((image, i) => <span key={i} className="relative h-16 w-16 overflow-hidden bg-cream"><Image src={image} alt="" fill sizes="96px" className="object-cover" /></span>)}
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{formatPrice(Number(order.total), locale)}</p>
                <p className={order.status === 'CANCELLED' ? 'mt-1 text-sm text-muted' : 'mt-1 text-sm text-gold-dark'}>{orderT(`s_${order.status}`)}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
