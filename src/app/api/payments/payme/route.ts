import { NextResponse } from 'next/server';
import { handlePayme } from '@/server/payments/payme';

/** Payme serveridan keladi: Basic kalit bilan himoyalangan. */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  return NextResponse.json(await handlePayme(request.headers.get('authorization'), body));
}
