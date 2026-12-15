import { z } from 'zod';
import { parseFilter } from '@/lib/catalog';
import { LOCALES } from '@/lib/locale';
import { getCatalog } from '@/server/catalog';
import { route } from '@/server/http';

export const GET = route(async (request) => {
  const params = request.nextUrl.searchParams;
  const locale = z.enum(LOCALES).catch('uz').parse(params.get('locale'));
  return getCatalog(parseFilter(params), locale);
}, { limit: ['catalog', 240, 60] });
