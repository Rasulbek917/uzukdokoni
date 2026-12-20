import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import { env } from './env';
import { getSettings } from './settings';

/*
 * Claude va Gemini uchun yagona chaqiruv: suhbat tarixi + JSON sxema → sxemaga mos javob.
 * Bir xizmat ishlamasa, navbatdagisi sinab ko'riladi (admin tanlovi: Sun'iy intellekt bo'limi).
 */

export type AiProvider = 'claude' | 'gemini';
export interface AiTurn {
  role: 'user' | 'assistant';
  content: string;
}

export async function aiProviders(): Promise<AiProvider[]> {
  const { ai } = await getSettings();
  const ready: Record<AiProvider, boolean> = { claude: Boolean(env.anthropic), gemini: Boolean(env.gemini) };
  if (ai.provider === 'off') return [];
  if (ai.provider !== 'auto') return ready[ai.provider] ? [ai.provider] : [];
  return (['claude', 'gemini'] as const).filter((p) => ready[p]);
}

const TIMEOUT = 90_000;

async function askClaude(system: string, turns: AiTurn[], schema: Record<string, unknown>, effort: 'low' | 'medium'): Promise<string> {
  const client = new Anthropic({ apiKey: env.anthropic!, timeout: TIMEOUT, maxRetries: 1 });
  const response = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    // Xavfsizlik filtri rad etsa, so'rov o'sha chaqiruv ichida zaxira modelda qayta bajariladi
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort, format: { type: 'json_schema', schema } },
    system,
    messages: turns,
  });
  if (response.stop_reason === 'refusal') throw new ApiError('aiRefused', 422);
  return response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
}

async function askGemini(system: string, turns: AiTurn[], schema: Record<string, unknown>): Promise<string> {
  const { key, model } = env.gemini!;
  const request = () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: turns.map((turn) => ({ role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text: turn.content }] })),
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema },
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  // Gemini band bo'lsa (429/500/503) qisqa kutib, yana ikki marta urinadi
  let response = await request();
  for (const wait of [1500, 4000]) {
    if (![429, 500, 503].includes(response.status)) break;
    await new Promise((resolve) => setTimeout(resolve, wait));
    response = await request();
  }
  if (!response.ok) throw new Error(`gemini ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const data = (await response.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[] };
  const candidate = data.candidates?.[0];
  if (candidate?.finishReason === 'SAFETY') throw new ApiError('aiRefused', 422);
  return (candidate?.content?.parts ?? []).filter((part) => !part.thought).map((part) => part.text ?? '').join('');
}

/** Javob ba'zan ```json … ``` ichida keladi: faqat JSON qismi olinadi. */
const jsonOf = (text: string) => JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as unknown;

/** Sxemaga mos javob. `schema` — zod (tekshiruv), `json` — xizmatga yuboriladigan JSON Schema. */
export async function askAi<T extends z.ZodType>(
  system: string,
  turns: AiTurn[],
  schema: T,
  json: Record<string, unknown>,
  { effort = 'low' }: { effort?: 'low' | 'medium' } = {},
): Promise<{ data: z.output<T>; provider: AiProvider }> {
  const providers = await aiProviders();
  if (!providers.length) throw new ApiError('aiOff', 503);
  for (const provider of providers) {
    try {
      const text = provider === 'claude' ? await askClaude(system, turns, json, effort) : await askGemini(system, turns, json);
      const parsed = schema.safeParse(jsonOf(text));
      if (!parsed.success) throw new Error(`${provider}: javob sxemaga mos emas`);
      return { data: parsed.data, provider };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      console.error(`[ai] ${provider} ishlamadi:`, error instanceof Error ? error.message : error);
    }
  }
  throw new ApiError('aiFailed', 502);
}

/** zod → JSON Schema (`$schema` kalitisiz: ba'zi xizmatlar uni qabul qilmaydi). */
export function jsonSchemaOf(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return rest;
}
