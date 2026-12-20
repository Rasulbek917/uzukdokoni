import { z } from 'zod';
import { askAnalyst } from '@/server/admin-ai';
import { body, route } from '@/server/http';
import { requireStaff } from '@/server/session';

const schema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(4000) }))
    .min(1)
    .max(24)
    .refine((turns) => turns.at(-1)?.role === 'user'),
});

/** Admin paneldagi AI tahlilchi: savolga javob, so'ralsa Telegramga hisobot. */
export const POST = route(async (request) => {
  await requireStaff('MANAGER');
  const { messages } = await body(request, schema);
  return askAnalyst(messages);
}, { limit: ['admin-ai', 60, 3600] });
