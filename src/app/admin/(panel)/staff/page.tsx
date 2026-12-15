import type { Metadata } from 'next';
import { StaffManager } from '@/components/admin/staff-manager';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';

export const metadata: Metadata = { title: 'Xodimlar' };

export default async function StaffPage() {
  const user = await staffPage('SUPER_ADMIN');
  const staff = await db.user.findMany({ where: { role: { not: 'CUSTOMER' } }, orderBy: { createdAt: 'asc' }, select: { id: true, name: true, email: true, phone: true, telegramId: true, role: true, active: true } });
  return <StaffManager me={user.id} staff={staff.map(({ telegramId, ...s }) => ({ ...s, phone: s.phone ?? '', telegram: telegramId !== null, name: s.name ?? '', email: s.email ?? '', role: s.role as 'ADMIN' }))} />;
}
