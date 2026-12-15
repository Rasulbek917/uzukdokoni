import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { ApiError } from '@/lib/api-error';
import { env } from './env';

export type UploadKind = 'image' | 'frame' | 'video' | 'glb' | 'preview';
const MB = 1024 * 1024;
const LIMITS: Record<UploadKind, number> = { image: 15 * MB, frame: 10 * MB, video: 60 * MB, glb: 25 * MB, preview: 2 * MB };

/** Turi fayl nomidan emas, ichidagi baytlardan aniqlanadi; rasmlar qayta kodlanadi (metama'lumot va zararli qo'shimchalarsiz). */
async function inspect(kind: UploadKind, data: Buffer): Promise<{ data: Buffer; ext: string; type: string }> {
  if (kind === 'glb') {
    if (data.toString('latin1', 0, 4) !== 'glTF' || data.readUInt32LE(8) !== data.length) throw new ApiError('badFile', 415);
    return { data, ext: 'glb', type: 'model/gltf-binary' };
  }
  if (kind === 'video') {
    if (data.toString('latin1', 4, 8) === 'ftyp') return { data, ext: 'mp4', type: 'video/mp4' };
    if (data.readUInt32BE(0) === 0x1a45dfa3) return { data, ext: 'webm', type: 'video/webm' };
    throw new ApiError('badFile', 415);
  }
  const size = { image: 2400, frame: 1000, preview: 900 }[kind];
  try {
    const image = sharp(data, { limitInputPixels: 60_000_000 });
    const { format } = await image.metadata();
    if (!format || !['jpeg', 'png', 'webp', 'avif', 'heif'].includes(format)) throw new Error(format);
    const output = await image
      .rotate()
      .resize(size, size, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: kind === 'frame' ? 82 : 88 })
      .toBuffer();
    return { data: output, ext: 'webp', type: 'image/webp' };
  } catch {
    throw new ApiError('badFile', 415);
  }
}

export async function store(kind: UploadKind, raw: Buffer): Promise<{ url: string; size: number }> {
  if (raw.length < 16) throw new ApiError('badFile', 415);
  if (raw.length > LIMITS[kind]) throw new ApiError('fileTooLarge', 413);
  const { data, ext, type } = await inspect(kind, raw);
  const key = `${kind}/${randomUUID()}.${ext}`;
  if (env.s3) {
    const { PutObjectCommand, S3Client } = await import('@aws-sdk/client-s3');
    const { bucket, publicUrl, ...config } = env.s3;
    await new S3Client(config).send(
      new PutObjectCommand({
        Bucket: bucket, Key: key, Body: data, ContentType: type, CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return { url: `${publicUrl}/${key}`, size: data.length };
  }
  // Vercel diski vaqtinchalik: production'da S3 shart
  if (process.env.VERCEL) throw new ApiError('storageMissing', 503);
  const target = path.join(process.cwd(), 'public', 'uploads', key);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, data);
  return { url: `/api/uploads/${key}`, size: data.length };
}
