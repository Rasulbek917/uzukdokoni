import { z } from 'zod';
import { body, route } from '@/server/http';
import { startTelegramLogin } from '@/server/telegram';

// Mobil tarmoqda ko'p odam bitta IP bilan chiqadi: chegara keng
export const POST = route(
  async (request) => startTelegramLogin((await body(request, z.object({ locale: z.enum(['uz', 'ru', 'en']) }))).locale),
  { limit: ['telegram-start', 90, 600] },
);
