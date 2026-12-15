import { ApiError } from '@/lib/api-error';
import { settingsSchemas, type SettingsKey } from '@/lib/settings';
import { refreshSite } from '@/server/admin';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { body, route } from '@/server/http';
import { requireStaff } from '@/server/session';

export const PUT = route<{ key: string }>(async (request, { key }) => {
  const user = await requireStaff('ADMIN');
  if (!Object.hasOwn(settingsSchemas, key)) throw new ApiError('notFound', 404);
  const value = await body(request, settingsSchemas[key as SettingsKey]);
  await db.siteSettings.upsert({ where: { key }, update: { value }, create: { key, value } });
  await audit(user.id, 'update', 'settings', key, value);
  refreshSite();
});
