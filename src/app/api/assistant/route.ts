import { z } from 'zod';
import { LOCALES } from '@/lib/locale';
import { askAssistant, ASSISTANT_TURNS } from '@/server/assistant';
import { body, route } from '@/server/http';

const schema = z.object({
  locale: z.enum(LOCALES),
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(1500) }))
    .min(1)
    .max(ASSISTANT_TURNS * 2)
    .refine((turns) => turns.at(-1)?.role === 'user'),
});

/** Saytdagi yon yordamchi: javob va (so'ralsa) ikki xil uzuk varianti. */
export const POST = route(async (request) => {
  const { messages, locale } = await body(request, schema);
  return askAssistant(messages, locale);
}, { limit: ['assistant', 40, 3600] });
