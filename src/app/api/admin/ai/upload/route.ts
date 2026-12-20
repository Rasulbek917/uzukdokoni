import { ApiError } from '@/lib/api-error';
import { saveUpload } from '@/server/admin-agent';
import { route } from '@/server/http';
import { requireStaff } from '@/server/session';

export const maxDuration = 60;

const MAX_FILE = 4 * 1024 * 1024;

/** Admin chatiga biriktirma: rasmlar yoki videodan ajratilgan kadrlar (bir so'rovda 4 MB gacha). */
export const POST = route(async (request) => {
  const user = await requireStaff('MANAGER');
  const form = await request.formData().catch(() => null);
  if (!form) throw new ApiError('validation', 400);
  const kind = form.get('kind') === 'frame' ? 'frame' : 'image';
  const files = form.getAll('file').filter((file): file is File => file instanceof File && file.size > 0);
  if (!files.length || files.length > 24) throw new ApiError('validation', 422);
  if (files.some((file) => file.size > MAX_FILE)) throw new ApiError('fileTooLarge', 413);
  const saved = [];
  for (const file of files) saved.push(await saveUpload(Buffer.from(await file.arrayBuffer()), kind, user.id));
  return { files: saved };
}, { limit: ['admin-ai-upload', 300, 3600] });
