import { db } from '@/server/db';

/** Bazada saqlangan fayl turi: rasmlar webp, chatda yasalgan video mp4/webm, 3D model GLB. */
function typeOf(style: string, data: Uint8Array): { type: string; ext: string } {
  if (style === 'glb') return { type: 'model/gltf-binary', ext: 'glb' };
  if (style === 'video') {
    const box = String.fromCharCode(...data.subarray(4, 8));
    return box === 'ftyp' ? { type: 'video/mp4', ext: 'mp4' } : { type: 'video/webm', ext: 'webm' };
  }
  return { type: 'image/webp', ext: 'webp' };
}

/**
 * AI studiyasi va admin chatida yaratilgan fayllar. Identifikator taxmin qilib bo'lmaydigan cuid; mahsulot sahifalarida ham ishlatiladi.
 * Video Safari'da ham o'ynashi uchun Range so'rovlari qo'llab-quvvatlanadi.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{20,40}$/.test(id)) return new Response(null, { status: 404 });
  const file = await db.aiImage.findUnique({ where: { id }, select: { data: true, style: true } });
  if (!file) return new Response(null, { status: 404 });
  const data = Buffer.from(file.data);
  const { type, ext } = typeOf(file.style, data);
  const download = new URL(request.url).searchParams.has('download');
  const headers: Record<string, string> = {
    'Content-Type': type,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
    ...(download && { 'Content-Disposition': `attachment; filename="ai-${file.style}-${id.slice(-6)}.${ext}"` }),
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (range && (range[1] || range[2])) {
    const size = data.length;
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    return new Response(data.subarray(start, end + 1), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) } });
  }
  return new Response(data, { headers: { ...headers, 'Content-Length': String(data.length) } });
}
