import { ApiError } from '@/lib/api-error';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { route } from '@/server/http';
import { readIdentity } from '@/server/identity';
import { requireStaff } from '@/server/session';

/** To'liq pasport ma'lumoti: ADMIN va yuqorisi. Har bir ochish tarixga yoziladi, qiymatlarning o'zi yozilmaydi. */
export const POST = route<{ id: string }>(
  async (_, { id }) => {
    const user = await requireStaff('ADMIN');
    if (!(await db.user.count({ where: { id, role: 'CUSTOMER' } }))) throw new ApiError('notFound', 404);
    const identity = await readIdentity(id);
    if (!identity) throw new ApiError('notFound', 404);
    if (identity === 'locked') throw new ApiError('identityLocked', 409);
    await audit(user.id, 'identityView', 'customers', id);
    return identity.data;
  },
  { limit: ['identity-view', 60, 3600] },
);
