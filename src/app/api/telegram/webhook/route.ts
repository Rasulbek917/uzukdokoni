import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { env } from '@/server/env';
import { handleTelegramUpdate, webhookSecret } from '@/server/telegram';

/** Telegram serveridan keladi: CSRF tekshiruvi o'rniga maxfiy sarlavha tekshiriladi. */
export async function POST(request: Request) {
  const given = Buffer.from(request.headers.get('x-telegram-bot-api-secret-token') ?? '');
  const expected = Buffer.from(webhookSecret());
  if (!env.telegram || given.length !== expected.length || !timingSafeEqual(given, expected)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  // Xato bo'lsa ham 200: aks holda Telegram shu xabarni qayta-qayta yuboradi
  await handleTelegramUpdate(await request.json().catch(() => null)).catch((error: unknown) => console.error('[telegram]', (error as { code?: string }).code ?? 'xato'));
  return NextResponse.json({ ok: true });
}
