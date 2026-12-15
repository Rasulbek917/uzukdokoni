import { getLocale, getTranslations } from 'next-intl/server';
import { MarkRead } from '@/components/account/mark-read';
import { Empty } from '@/components/ui/bits';
import { cn } from '@/lib/cn';
import { formatDate, type Locale } from '@/lib/locale';
import { db } from '@/server/db';
import { currentUser } from '@/server/session';

export default async function NotificationsPage() {
  const [user, t, orderT, locale] = await Promise.all([currentUser(), getTranslations('account'), getTranslations('order'), getLocale() as Promise<Locale>]);
  if (!user) return null;
  const rows = await db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 60 });
  if (!rows.length) return <Empty title={t('noNotifications')} />;
  // Matn mijozning tilida shu yerda yig'iladi: bazada faqat buyurtma raqami va holat turadi
  const text = (type: string, data: { number?: string; status?: string }) => {
    const number = data.number ?? '';
    if (type === 'PAYMENT') return t('n_payment', { number });
    if (type === 'PRODUCTION') return t('n_production', { number, status: orderT(`p_${data.status}` as 'p_REVIEW') });
    return t('n_order', { number, status: orderT(`s_${data.status}` as 's_NEW') });
  };
  return (
    <>
      <ul className="border-t border-line">
        {rows.map((row) => (
          <li key={row.id} className="flex items-baseline justify-between gap-6 border-b border-line py-4">
            <p className={cn(!row.readAt && 'font-semibold')}>{text(row.type, row.data as { number?: string; status?: string })}</p>
            <time dateTime={row.createdAt.toISOString()} className="shrink-0 text-xs text-muted tabular-nums">{formatDate(row.createdAt, locale, true)}</time>
          </li>
        ))}
      </ul>
      {rows.some((row) => !row.readAt) && <MarkRead />}
    </>
  );
}
