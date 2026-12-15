import { productSchema } from '@/lib/admin-product';
import { saveProduct } from '@/server/admin';
import { body, route } from '@/server/http';
import { requireStaff } from '@/server/session';

export const POST = route(async (request) => {
  const user = await requireStaff('ADMIN');
  return saveProduct(null, await body(request, productSchema), user.id);
});
