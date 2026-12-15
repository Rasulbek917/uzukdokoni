import { db } from '@/server/db';
import { route } from '@/server/http';
import { requireUser } from '@/server/session';

/** Dizayn kabinetdan olib tashlanadi; havolasi ulashilgan bo'lsa, ochilaveradi. */
export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  const user = await requireUser();
  await db.savedRingDesign.update({ where: { id, userId: user.id }, data: { userId: null } });
});
