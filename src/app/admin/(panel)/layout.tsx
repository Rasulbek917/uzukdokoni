import type { ReactNode } from 'react';
import { AdminNav } from '@/components/admin/nav';
import { formatDate } from '@/lib/locale';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await staffPage('MANAGER');
  const [orders, reviews] = await Promise.all([db.order.count({ where: { status: 'NEW' } }), db.review.count({ where: { status: 'PENDING' } })]);
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[256px_minmax(0,1fr)] lg:grid-rows-[4rem_1fr]">
      <AdminNav role={user.role as 'ADMIN'} name={user.name ?? user.email ?? ''} date={formatDate(new Date())} counts={{ orders, reviews }} />
      <main className="min-w-0 bg-cream px-4 pt-7 pb-20 md:px-8 lg:px-10 lg:pt-9">{children}</main>
    </div>
  );
}
