import type { Metadata } from 'next';
import { AdminAi } from '@/components/admin/admin-ai';
import { Head } from '@/components/admin/bits';
import { staffPage } from '@/server/admin';
import { aiProviders } from '@/server/ai';
import { env } from '@/server/env';
import { adminChatIds } from '@/server/telegram';

export const metadata: Metadata = { title: 'AI tahlilchi' };

export default async function AdminAiPage() {
  await staffPage('MANAGER');
  const [providers, chats] = await Promise.all([aiProviders(), adminChatIds()]);
  return (
    <>
      <Head title="AI tahlilchi" lead="Savdo, mahsulotlar va mijozlar bo‘yicha savol bering. «Bugungi tahlilni Telegramga yubor» desangiz, grafik va eng ko‘p sotilgan buyumlar rasmlari bilan botga hisobot ketadi." />
      <AdminAi ready={providers.length > 0} provider={providers[0] ?? null} telegram={Boolean(env.telegram) && chats.length > 0} />
    </>
  );
}
