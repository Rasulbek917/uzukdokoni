import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { isResource, resourceSchema } from '@/lib/admin-resources';
import { reorderResource, saveResource } from '@/server/admin';
import { body, route } from '@/server/http';
import { requireStaff } from '@/server/session';

type Params = { resource: string };
const known = (key: string) => {
  if (!isResource(key)) throw new ApiError('notFound', 404);
  return key;
};

export const POST = route<Params>(async (request, { resource }) => {
  const user = await requireStaff('ADMIN');
  const key = known(resource);
  return saveResource(key, null, await body(request, resourceSchema(key)), user.id);
});

export const PATCH = route<Params>(async (request, { resource }) => {
  const user = await requireStaff('ADMIN');
  const { ids } = await body(request, z.object({ ids: z.array(z.string().max(40)).min(1).max(300) }));
  await reorderResource(known(resource), ids, user.id);
});
