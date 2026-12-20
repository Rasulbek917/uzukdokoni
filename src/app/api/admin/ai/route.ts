import { z } from 'zod';
import { runAgent } from '@/server/admin-agent';
import { body, route } from '@/server/http';
import { hasRole, requireStaff } from '@/server/session';

export const maxDuration = 300;

const ids = z.array(z.string().regex(/^[a-z0-9]{20,40}$/));
const schema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().max(6000), images: ids.max(10).optional(), frames: ids.max(144).optional() }))
    .min(1)
    .max(40)
    .refine((turns) => turns.at(-1)?.role === 'user'),
});

/** Admin agenti: bitta chat orqali panelni boshqaradi (buyurtma, mahsulot, rasm, 360°, tahlil, Telegram). */
export const POST = route(async (request) => {
  const user = await requireStaff('MANAGER');
  const { messages } = await body(request, schema);
  return runAgent(messages, { id: user.id, name: user.name, email: user.email, role: user.role }, hasRole(user.role, 'ADMIN'));
}, { limit: ['admin-ai', 120, 3600] });
