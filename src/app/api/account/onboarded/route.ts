import { db } from '@/server/db';
import { route } from '@/server/http';
import { requireUser } from '@/server/session';

/** «Keyinroq»: ma'lumot so'rash oynasi bu hisobga qayta chiqmaydi. */
export const POST = route(async () => {
  const user = await requireUser();
  await db.user.update({ where: { id: user.id }, data: { onboardedAt: new Date() } });
});
