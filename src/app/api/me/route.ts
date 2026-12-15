import { db } from '@/server/db';
import { route } from '@/server/http';
import { currentUser } from '@/server/session';

export const GET = route(async () => {
  const user = await currentUser();
  if (!user) return { user: null };
  const unread = await db.notification.count({ where: { userId: user.id, readAt: null } });
  return { user: { id: user.id, name: user.name, phone: user.phone, email: user.email, staff: user.role !== 'CUSTOMER', onboarded: user.onboardedAt !== null }, unread };
});
