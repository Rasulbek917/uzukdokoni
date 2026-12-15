import 'server-only';
import { cache } from 'react';
import { DEFAULT_SETTINGS, settingsSchemas, type Settings, type SettingsKey } from '@/lib/settings';
import { db } from './db';

export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await db.siteSettings.findMany();
  const result = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
  for (const { key, value } of rows) {
    const parsed = settingsSchemas[key as SettingsKey]?.safeParse(value);
    if (parsed?.success) result[key] = parsed.data;
  }
  return result as unknown as Settings;
});
