import { z } from 'zod';
import { body, route } from '@/server/http';
import { telegramLoginStatus } from '@/server/telegram';

export const POST = route(async (request) => ({ status: await telegramLoginStatus((await body(request, z.object({ secret: z.string().min(20).max(64) }))).secret) }));
