import { z } from 'zod';
import { LOCALES } from '@/lib/locale';
import { AI_PROMPT_MAX } from '@/lib/ring-ai';
import { body, route } from '@/server/http';
import { designRingWithAi } from '@/server/ring-ai';

const schema = z.object({
  prompt: z.string().trim().min(3).max(AI_PROMPT_MAX),
  locale: z.enum(LOCALES),
});

/** Mijoz matnidan uzuk sozlamasi (narxni mijoz tomoni quoteRing bilan hisoblaydi). */
export const POST = route(async (request) => {
  const { prompt, locale } = await body(request, schema);
  return designRingWithAi(prompt, locale);
}, { limit: ['ai-ring', 15, 3600] });
