import type { Metadata } from 'next';
import { Head, Tabs } from '@/components/admin/bits';
import { SettingsForm } from '@/components/admin/settings-form';
import { settingsSchemas, type SettingsKey } from '@/lib/settings';
import { staffPage } from '@/server/admin';
import { getSettings } from '@/server/settings';

export const metadata: Metadata = { title: 'Matn va sozlamalar' };
const TITLES: Record<SettingsKey, string> = { contact: 'Aloqa', delivery: 'Yetkazish', home: 'Bosh sahifa', about: 'Brend haqida', info: 'Axborot sahifalari', configurator: 'Konstruktor narxi', footer: 'Pastki qism', telegram: 'Telegram xabarnoma', ai: 'Sun’iy intellekt' };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await staffPage('ADMIN');
  const { tab } = await searchParams;
  const key = (tab && Object.hasOwn(settingsSchemas, tab) ? tab : 'contact') as SettingsKey;
  const settings = await getSettings();
  return (
    <>
      <Head title="Matn va sozlamalar" />
      <Tabs name="tab" value={key} params={{}} items={Object.entries(TITLES)} />
      <SettingsForm key={key} name={key} initial={settings[key]} />
    </>
  );
}
