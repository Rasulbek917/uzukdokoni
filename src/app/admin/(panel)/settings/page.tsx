import type { Metadata } from 'next';
import { CredentialsForm } from '@/components/account/credentials-form';
import { Head, Panel, Tabs } from '@/components/admin/bits';
import { SettingsForm } from '@/components/admin/settings-form';
import { settingsSchemas, type SettingsKey } from '@/lib/settings';
import { staffPage } from '@/server/admin';
import { credentialsState } from '@/server/credentials';
import { hasRole } from '@/server/session';
import { getSettings } from '@/server/settings';

export const metadata: Metadata = { title: 'Matn va sozlamalar' };
const TITLES: Record<SettingsKey, string> = { contact: 'Aloqa', delivery: 'Yetkazish', home: 'Bosh sahifa', about: 'Brend haqida', info: 'Axborot sahifalari', configurator: 'Konstruktor narxi', footer: 'Pastki qism', telegram: 'Telegram xabarnoma', ai: 'Sun’iy intellekt' };
const LOGIN = 'login';
const ITEMS: [string, string][] = [[LOGIN, 'Login va parol'], ...Object.entries(TITLES)];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  if (tab === LOGIN) {
    // O'z login va parolini har qanday xodim, menejer ham almashtiradi
    const user = await staffPage('MANAGER');
    const credentials = await credentialsState(user.id);
    return (
      <>
        <Head title={hasRole(user.role, 'ADMIN') ? 'Matn va sozlamalar' : 'Login va parol'} />
        {hasRole(user.role, 'ADMIN') && <Tabs name="tab" value={LOGIN} params={{}} items={ITEMS} />}
        <Panel title="Login va parol" note="Panelga kirish uchun. Parol almashsa, boshqa qurilmalardagi seanslar yopiladi." className="max-w-3xl"><CredentialsForm key={credentials.email} {...credentials} /></Panel>
      </>
    );
  }
  await staffPage('ADMIN');
  const key = (tab && Object.hasOwn(settingsSchemas, tab) ? tab : 'contact') as SettingsKey;
  const settings = await getSettings();
  return (
    <>
      <Head title="Matn va sozlamalar" />
      <Tabs name="tab" value={key} params={{}} items={ITEMS} />
      <SettingsForm key={key} name={key} initial={settings[key]} />
    </>
  );
}
