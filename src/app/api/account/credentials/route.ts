import { credentialsSchema } from '@/lib/credentials';
import { changeCredentials } from '@/server/credentials';
import { body, route } from '@/server/http';
import { requireUser } from '@/server/session';

/** O'z login va parolini almashtirish (mijoz va xodim uchun bitta yo'l). */
export const PATCH = route(async (request) => {
  const user = await requireUser();
  return changeCredentials(user.id, await body(request, credentialsSchema));
}, { limit: ['credentials', 30, 900] });
