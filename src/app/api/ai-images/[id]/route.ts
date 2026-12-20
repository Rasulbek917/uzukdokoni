import { db } from '@/server/db';

/** AI studiyasida yaratilgan rasm. Identifikator taxmin qilib bo'lmaydigan cuid; mahsulot sahifalarida ham ishlatiladi. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{20,40}$/.test(id)) return new Response(null, { status: 404 });
  const image = await db.aiImage.findUnique({ where: { id }, select: { data: true, style: true } });
  if (!image) return new Response(null, { status: 404 });
  const download = new URL(request.url).searchParams.has('download');
  return new Response(Buffer.from(image.data), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      ...(download && { 'Content-Disposition': `attachment; filename="ai-${image.style}-${id.slice(-6)}.webp"` }),
    },
  });
}
