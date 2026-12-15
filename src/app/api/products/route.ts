import { z } from 'zod';
import { LOCALES } from '@/lib/locale';
import { getCardsByIds, getRecommended } from '@/server/catalog';
import { route } from '@/server/http';

const schema = z.object({
  locale: z.enum(LOCALES).default('uz'),
  ids: z.string().max(2000).default('').transform((value) => value.split(',').filter((id) => /^[a-z0-9]{10,40}$/.test(id)).slice(0, 40)),
  mode: z.enum(['list', 'recommended']).default('list'),
});

export const GET = route(async (request) => {
  const { locale, ids, mode } = schema.parse(Object.fromEntries(request.nextUrl.searchParams));
  return mode === 'recommended' ? getRecommended(ids, locale) : getCardsByIds(ids, locale);
});
