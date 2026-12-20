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
export const CLAUDE_MODEL = 'claude-opus-5-5';

/** Bir chaqiruv natijasi: matn va sarf (jurnal uchun). */
interface Reply {
  text: string;
  model: string;
  input?: number | undefined;
  output?: number | undefined;
}

/** Jurnalga yoziladigan chaqiruv turi: AI markazidagi sarf bo'limi shu bo'yicha guruhlaydi. */
export type AiKind = 'analyst' | 'description' | 'marketing' | 'insights' | 'assistant' | 'ring' | 'image' | 'agent';

/** Har chaqiruv AiEvent jadvaliga yoziladi; jurnal yozilmasa ham asosiy ish to'xtamaydi. */
export async function logAi(event: { kind: AiKind; provider: string; model: string; ok: boolean; error?: string; input?: number | undefined; output?: number | undefined; ms: number }) {
  const { db } = await import('./db');
  await db.aiEvent
    .create({ data: { kind: event.kind, provider: event.provider, model: event.model, ok: event.ok, error: event.error?.slice(0, 300) ?? null, inputTokens: event.input ?? null, outputTokens: event.output ?? null, ms: event.ms } })
    .catch((error: unknown) => console.error('[ai] jurnal yozilmadi:', error instanceof Error ? error.message : error));
}

async function askClaude(system: string, turns: AiTurn[], schema: Record<string, unknown>, effort: 'low' | 'medium'): Promise<Reply> {
  const client = new Anthropic({ apiKey: env.anthropic!, timeout: TIMEOUT, maxRetries: 1 });
  const response = await client.beta.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 16000,
    // Xavfsizlik filtri rad etsa, so'rov o'sha chaqiruv ichida zaxira modelda qayta bajariladi
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort, format: { type: 'json_schema', schema } },
    system,
    messages: turns,
  });
  if (response.stop_reason === 'refusal') throw new ApiError('aiRefused', 422);
  return {
    text: response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join(''),
    model: response.model, input: response.usage.input_tokens, output: response.usage.output_tokens,
  };
}

type GeminiPart = { text?: string; thought?: boolean; inlineData?: { mimeType: string; data: string } };
interface GeminiResponse {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
}

/** Gemini so'rovi: band bo'lsa (429/500/503) qisqa kutib, yana ikki marta urinadi. */
export async function callGemini(model: string, payload: object, timeout = TIMEOUT): Promise<GeminiResponse> {
  const request = () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.gemini!.key },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeout),
  });
  let response = await request();
  for (const wait of [1500, 4000]) {
    if (![429, 500, 503].includes(response.status)) break;
    // Kvota tugagan bo'lsa (vaqtinchalik bandlik emas), qayta urinish foyda bermaydi
    if (response.status === 429 && /quota/i.test(await response.clone().text())) break;
    await new Promise((resolve) => setTimeout(resolve, wait));
    response = await request();
  }
  if (!response.ok) throw new Error(`gemini ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const data = (await response.json()) as GeminiResponse;
  if (data.promptFeedback?.blockReason || data.candidates?.[0]?.finishReason === 'SAFETY' || data.candidates?.[0]?.finishReason === 'IMAGE_SAFETY')
    throw new ApiError('aiRefused', 422);
  return data;
}

export const geminiUsage = (data: GeminiResponse) => ({
  input: data.usageMetadata?.promptTokenCount,
  output: (data.usageMetadata?.candidatesTokenCount ?? 0) + (data.usageMetadata?.thoughtsTokenCount ?? 0) || undefined,
});

async function askGemini(system: string, turns: AiTurn[], schema: Record<string, unknown>): Promise<Reply> {
  const { model } = env.gemini!;
  const data = await callGemini(model, {
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((turn) => ({ role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text: turn.content }] })),
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema },
  });
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  return { text: parts.filter((part) => !part.thought).map((part) => part.text ?? '').join(''), model, ...geminiUsage(data) };
}

/** Javob ba'zan ```json … ``` ichida keladi: faqat JSON qismi olinadi. */
const jsonOf = (text: string) => JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as unknown;

/** Sxemaga mos javob. `schema` — zod (tekshiruv), `json` — xizmatga yuboriladigan JSON Schema. */
export async function askAi<T extends z.ZodType>(
  system: string,
  turns: AiTurn[],
  schema: T,
  json: Record<string, unknown>,
  { effort = 'low', kind }: { effort?: 'low' | 'medium'; kind: AiKind },
): Promise<{ data: z.output<T>; provider: AiProvider }> {
  const providers = await aiProviders();
  if (!providers.length) throw new ApiError('aiOff', 503);
  for (const provider of providers) {
    const started = Date.now();
    const model = provider === 'claude' ? CLAUDE_MODEL : env.gemini!.model;
    try {
      const reply = provider === 'claude' ? await askClaude(system, turns, json, effort) : await askGemini(system, turns, json);
      const parsed = schema.safeParse(jsonOf(reply.text));
      if (!parsed.success) throw new Error(`${provider}: javob sxemaga mos emas`);
      await logAi({ kind, provider, model: reply.model, ok: true, input: reply.input, output: reply.output, ms: Date.now() - started });
      return { data: parsed.data, provider };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await logAi({ kind, provider, model, ok: false, error: error instanceof ApiError ? error.code : message, ms: Date.now() - started });
      if (error instanceof ApiError) throw error;
      console.error(`[ai] ${provider} ishlamadi:`, message);
    }
  }
  throw new ApiError('aiFailed', 502);
}

/** zod → JSON Schema (`$schema` kalitisiz: ba'zi xizmatlar uni qabul qilmaydi). */
export function jsonSchemaOf(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return rest;
}
