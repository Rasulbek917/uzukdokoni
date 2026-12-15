import { identitySchema } from '@/lib/identity';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { saveIdentity } from '@/server/identity';
import { requireUser } from '@/server/session';

/** To'liq qiymat mijozning o'ziga ham qaytarilmaydi: sahifada faqat oxirgi raqamlari ko'rinadi. */
export const PUT = route(
  async (request) => {
    const user = await requireUser();
    const { consent: _consent, ...data } = await body(request, identitySchema);
    await saveIdentity(user.id, data);
    await db.user.update({ where: { id: user.id }, data: { onboardedAt: new Date(), ...(!user.name && { name: data.fullName }) } });
  },
  { limit: ['identity', 30, 3600] },
);

export const DELETE = route(async () => {
  const user = await requireUser();
  await db.identity.deleteMany({ where: { userId: user.id } });
});
