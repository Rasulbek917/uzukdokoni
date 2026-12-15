import { ApiError } from '@/lib/api-error';
import { isResource, resourceSchema } from '@/lib/admin-resources';
import { removeResource, saveResource } from '@/server/admin';
import { body, route } from '@/server/http';
import { requireStaff } from '@/server/session';

type Params = { resource: string; id: string };

export const PUT = route<Params>(async (request, { resource, id }) => {
  const user = await requireStaff('ADMIN');
  if (!isResource(resource)) throw new ApiError('notFound', 404);
  return saveResource(resource, id, await body(request, resourceSchema(resource)), user.id);
});

export const DELETE = route<Params>(async (_request, { resource, id }) => {
  const user = await requireStaff('ADMIN');
  if (!isResource(resource)) throw new ApiError('notFound', 404);
  await removeResource(resource, id, user.id);
});
