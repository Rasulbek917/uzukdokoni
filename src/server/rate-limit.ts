import 'server-only';
import type { Redis } from 'ioredis';
import { ApiError } from '@/lib/api-error';
import { db } from './db';
import { env } from './env';

let redis: Promise<Redis> | null = null;
const connect = () =>
  (redis ??= import('ioredis').then(({ Redis }) => new Redis(env.redisUrl!, { maxRetriesPerRequest: 1 })));

/** `seconds` ichida `max` martadan ko'p bo'lsa 429. Redis bo'lmasa hisob PostgreSQL'da yuradi. */
export async function rateLimit(key: string, max: number, seconds: number): Promise<void> {
  let count: number;
  if (env.redisUrl) {
    const client = await connect();
    count = await client.incr(`rl:${key}`);
    if (count === 1) await client.expire(`rl:${key}`, seconds);
  } else {
    const rows = await db.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${key}, 1, now() + make_interval(secs => ${seconds}::int))
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
      RETURNING "count"`;
    count = rows[0]?.count ?? 1;
    if (Math.random() < 0.01) void db.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } }).catch(() => {});
  }
  if (count > max) throw new ApiError('tooMany', 429);
}
