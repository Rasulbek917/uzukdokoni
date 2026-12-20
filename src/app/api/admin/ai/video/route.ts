import { ApiError } from '@/lib/api-error';
import { attachVideo, saveVideo } from '@/server/admin-agent';
import { route } from '@/server/http';
import { hasRole, requireStaff } from '@/server/session';

export const maxDuration = 60;

/** Vercel so'rov tanasi chegarasi 4,5 MB; brauzer videoni shundan kichik qilib yasaydi. */
const MAX_FILE = 4.3 * 1024 * 1024;

/** Admin chatida brauzerda yasalgan video: saqlanadi va so'ralsa mahsulotga qo'yiladi. */
export const POST = route(async (request) => {
  const user = await requireStaff('MANAGER');
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File) || !file.size) throw new ApiError('validation', 422);
  if (file.size > MAX_FILE) throw new ApiError('fileTooLarge', 413);
  const productId = String(form?.get('productId') ?? '').trim() || null;
  if (productId && !/^[a-z0-9]{20,40}$/.test(productId)) throw new ApiError('validation', 422);
  const video = await saveVideo(Buffer.from(await file.arrayBuffer()), user.id, productId);
  let attached = false;
  if (productId && form?.get('attach') === '1') {
    if (!hasRole(user.role, 'ADMIN')) throw new ApiError('forbidden', 403);
    await attachVideo(video.id, productId, user.id);
    attached = true;
  }
  return { ...video, attached };
}, { limit: ['admin-ai-video', 60, 3600] });
