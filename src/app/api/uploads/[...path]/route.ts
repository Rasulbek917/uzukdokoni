import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';

const TYPES: Record<string, string> = { webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm', glb: 'model/gltf-binary' };

/** Mahalliy omborxona (S3 ulanmaganda). Nomlar serverda yaratilgan, shuning uchun qat'iy qolipga tekshiriladi. */
export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const key = (await params).path.join('/');
  const match = /^(image|frame|video|glb|preview)\/[0-9a-f-]{36}\.(webp|mp4|webm|glb)$/.exec(key);
  if (!match) return new Response(null, { status: 404 });
  const file = path.join(process.cwd(), 'public', 'uploads', key);
  const info = await stat(/* turbopackIgnore: true */ file).catch(() => null);
  if (!info) return new Response(null, { status: 404 });
  const headers: Record<string, string> = {
    'Content-Type': TYPES[match[2]!]!, 'Cache-Control': 'public, max-age=31536000, immutable', 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff',
  };
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '');
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
  const stream = Readable.toWeb(createReadStream(/* turbopackIgnore: true */ file, { start, end })) as ReadableStream;
  return new Response(stream, {
    status: range ? 206 : 200,
    headers: { ...headers, 'Content-Length': String(end - start + 1), ...(range && { 'Content-Range': `bytes ${start}-${end}/${info.size}` }) },
  });
}
