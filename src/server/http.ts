import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { rateLimit } from './rate-limit';

type Context<P> = { params: Promise<P> };
type Handler<P> = (request: NextRequest, params: P) => Promise<unknown>;

export const clientIp = (request: NextRequest) =>
  request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local';

/** Boshqa saytdan yuborilgan o'zgartirish so'rovlarini rad etadi (CSRF). */
function assertSameOrigin(request: NextRequest) {
  if (request.method === 'GET' || request.method === 'HEAD') return;
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (origin ? new URL(origin).host !== host : request.headers.get('sec-fetch-site') === 'cross-site')
    throw new ApiError('forbidden', 403);
}

/** Barcha API yo'llari uchun umumiy qobiq: CSRF, chastota cheklovi va xatolarni bir xil ko'rinishga keltirish. */
export function route<P = Record<string, never>>(
  handler: Handler<P>,
  options: { limit?: [name: string, max: number, seconds: number] } = {},
) {
  return async (request: NextRequest, context: Context<P>) => {
    try {
      assertSameOrigin(request);
      if (options.limit) {
        const [name, max, seconds] = options.limit;
        await rateLimit(`${name}:${clientIp(request)}`, max, seconds);
      }
      const result = await handler(request, await context.params);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError)
    return NextResponse.json({ error: error.code, details: error.details }, { status: error.status });
  if (error instanceof z.ZodError)
    return NextResponse.json(
      { error: 'validation', details: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) },
      { status: 422 },
    );
  const code = (error as { code?: string } | null)?.code;
  if (code === 'P2002') return NextResponse.json({ error: 'duplicate' }, { status: 409 });
  if (code === 'P2025') return NextResponse.json({ error: 'notFound' }, { status: 404 });
  if (code === 'P2003') return NextResponse.json({ error: 'inUse' }, { status: 409 });
  console.error(error);
  return NextResponse.json({ error: 'server' }, { status: 500 });
}

export async function body<T extends z.ZodType>(request: NextRequest, schema: T): Promise<z.output<T>> {
  const raw: unknown = await request.json().catch(() => {
    throw new ApiError('validation', 400);
  });
  return schema.parse(raw);
}
