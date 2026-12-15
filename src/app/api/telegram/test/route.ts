import { z } from 'zod';
import { phoneSchema } from '@/lib/order';
import { body, route } from '@/server/http';
import { simulateTelegram } from '@/server/telegram';

/** Faqat bot ulanmagan ishlab chiqish muhitida ishlaydi, aks holda 404. */
export const POST = route(async (request) => {
  const { start, phone } = await body(request, z.object({ start: z.string().regex(/^[\w-]{32}$/), phone: phoneSchema }));
  return simulateTelegram(start, phone);
});
