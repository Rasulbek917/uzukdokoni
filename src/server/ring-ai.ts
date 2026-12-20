import 'server-only';
import type { Locale } from '@/lib/locale';
import { draftJsonSchema, draftSchema, draftToConfig, ringAiBrief } from '@/lib/ring-ai';
import { askAi } from './ai';
import { getRingOptions } from './ring-options';

export { aiProviders } from './ai';

/** Mijoz matnidan uzuk sozlamasi (konstruktordagi «So'z bilan tushuntiring»). */
export async function designRingWithAi(prompt: string, locale: Locale) {
  const options = await getRingOptions();
  const { data, provider } = await askAi(ringAiBrief(options, locale), [{ role: 'user', content: prompt }], draftSchema(options), draftJsonSchema(options), { kind: 'ring' });
  return { config: draftToConfig(options, data), note: data.note.slice(0, 400), provider };
}
