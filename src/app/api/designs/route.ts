import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { quoteRing, ringConfigSchema } from '@/lib/ring-config';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { getRingOptions } from '@/server/ring-options';
import { currentUser } from '@/server/session';
import { store } from '@/server/storage';

const schema = z.object({
  config: ringConfigSchema,
  name: z.string().trim().max(60).nullish(),
  /** Konstruktor suratining data URL'i */
  preview: z.string().max(2_000_000).regex(/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/).nullish(),
});

/** Dizaynni saqlaydi va ulashish kodini qaytaradi. Narx serverda qayta hisoblanadi. */
export const POST = route(async (request) => {
  const { config, name, preview } = await body(request, schema);
  const quote = quoteRing(await getRingOptions(), config);
  if (!quote) throw new ApiError('badConfig', 422);
  const model = await db.ringModel.findUniqueOrThrow({ where: { slug: config.model }, select: { id: true } });
  const user = await currentUser();
  const image = preview ? await store('preview', Buffer.from(preview.slice(preview.indexOf(',') + 1), 'base64')) : null;
  const code = randomBytes(9).toString('base64url');
  await db.ringConfiguration.create({
    data: {
      ringModelId: model.id, config, previewUrl: image?.url, weightMg: quote.weightMg, breakdown: { ...quote }, price: quote.total,
      saved: { create: { userId: user?.id, shareCode: code, name: name || null } },
    },
  });
  return { code, price: quote.total };
}, { limit: ['design', 40, 3600] });
