import { db } from '@/server/db';
import { route } from '@/server/http';
import { requireUser } from '@/server/session';

export const POST = route(async () => {
  const user = await requireUser();
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
});
