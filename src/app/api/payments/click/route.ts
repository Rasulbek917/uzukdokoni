import { NextResponse } from 'next/server';
import { handleClick } from '@/server/payments/click';

/** Click serveridan keladi: CSRF tekshiruvi o'rniga imzo tekshiriladi. */
export async function POST(request: Request) {
  const type = request.headers.get('content-type') ?? '';
  const body: unknown = type.includes('json')
    ? await request.json().catch(() => null)
    : Object.fromEntries(new URLSearchParams(await request.text()));
  return NextResponse.json(await handleClick(body));
}
