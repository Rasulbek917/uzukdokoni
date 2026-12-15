import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { audit } from '@/server/audit';
import { route } from '@/server/http';
import { requireStaff } from '@/server/session';
import { store } from '@/server/storage';

export const maxDuration = 60;

export const POST = route(async (request) => {
  const user = await requireStaff('ADMIN');
  const form = await request.formData().catch(() => null);
  const kind = z.enum(['image', 'frame', 'video', 'glb']).parse(form?.get('kind'));
  const file = form?.get('file');
  if (!(file instanceof File)) throw new ApiError('badFile', 415);
  const saved = await store(kind, Buffer.from(await file.arrayBuffer()));
  await audit(user.id, 'upload', kind, null, saved);
  return saved;
}, { limit: ['upload', 400, 600] });
