import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { LOCALES } from '@/lib/locale';
import { getProduct } from '@/server/catalog';
import { route } from '@/server/http';

export const GET = route<{ slug: string }>(async (request, { slug }) => {
  const locale = z.enum(LOCALES).catch('uz').parse(request.nextUrl.searchParams.get('locale'));
  const product = await getProduct(slug, locale);
  if (!product) throw new ApiError('notFound', 404);
  return product;
});
