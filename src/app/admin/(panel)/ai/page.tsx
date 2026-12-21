import type { Metadata } from 'next';
import { AgentChat } from '@/components/admin/agent-chat';
import { staffPage } from '@/server/admin';
import { aiProviders } from '@/server/ai';
import { aiStatus, type AiStatus } from '@/server/ai-center';
import { env } from '@/server/env';
import { hasRole } from '@/server/session';
import { adminChatIds } from '@/server/telegram';

export const metadata: Metadata = { title: 'AI yordamchi' };

function claudeState(status: AiStatus) {
  if (!status.claude.key) return { ok: false, text: 'Claude ulanmagan' };
  const last = status.claude.last;
  if (last && !last.ok) return { ok: false, text: /credit|balance/i.test(last.error ?? '') ? 'Claude: kredit tugagan' : 'Claude: oxirgi so‘rov xato' };
  return { ok: true, text: 'Claude tayyor' };
}

/** Yagona AI chat: panelni oddiy so'z bilan boshqarish. */
export default async function AiPage() {
  const user = await staffPage('MANAGER');
  const [providers, status, chats] = await Promise.all([aiProviders(), aiStatus(), env.telegram ? adminChatIds() : []]);
  const claude = claudeState(status);
  const active = providers.find((p) => p !== 'claude' || claude.ok) ?? providers[0];
  return (
    <AgentChat
      status={{
        ready: providers.length > 0,
        model: active === 'claude' ? 'Claude Opus 5.5' : `Gemini · ${env.gemini?.agentModel ?? ''}`,
        claude, imageQuota: status.imageQuota || status.cloudflareKeyError, imageLabel: status.cloudflareKeyError ? 'AI rasm: Cloudflare tokeni rad etildi' : status.cloudflare ? 'AI rasm: Cloudflare (tekin)' : 'AI rasm yaratish', telegram: chats.length > 0, admin: hasRole(user.role, 'ADMIN'),
      }}
    />
  );
}
