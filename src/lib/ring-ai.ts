import { z } from 'zod';
import { pick, type Locale } from './locale';
import {
  DEFAULT_CONFIG, DECOR_PRICES, ENGRAVING_MAX, EXTRA_CARATS, EXTRA_MAX, allowedCarats, extraPrice, fitConfig, modelForShape, ringConfigSchema,
  type RingConfig, type RingOptions,
} from './ring-config';
import { ENGRAVING_FONTS, METAL_CODES, PATTERNS, RING_SHAPES, STONE_SHAPES } from './ring-look';

/*
 * Matndan uzuk: sun'iy intellekt faqat shu «qoralama»ni to'ldiradi (millimetr, karat, gradusda —
 * odam tilida), keyin draftToConfig uni bazadagi haqiqiy tanlovlarga yaqinlashtiradi.
 * Narxni AI emas, har doimgidek quoteRing hisoblaydi.
 */

export const AI_PROMPT_MAX = 600;

const nullable = <T extends z.ZodType>(schema: T) => schema.nullable();

/** Mavjud tanlovlar enum bo'lib schema ichiga tushadi, shunda AI yo'q kodni o'ylab topa olmaydi. */
export function draftSchema(options: RingOptions) {
  const gems = options.gemstones.map((g) => g.code) as [string, ...string[]];
  return z.strictObject({
    title: z.string(),
    shape: z.enum(RING_SHAPES),
    pattern: nullable(z.enum(PATTERNS)),
    milgrain: z.boolean(),
    pave: z.boolean(),
    sideStones: z.boolean(),
    accentMetal: nullable(z.enum(METAL_CODES)),
    metal: z.enum(options.metals.map((m) => m.code) as [string, ...string[]]),
    purity: z.number(),
    sizeMm: z.number(),
    widthMm: z.number(),
    stone: nullable(z.strictObject({ code: z.enum(gems), shape: z.enum(STONE_SHAPES), carat: z.number() })),
    extras: z.array(z.strictObject({ code: z.enum(gems), carat: z.number(), angleDeg: z.number(), across: z.number() })),
    engraving: nullable(z.strictObject({ kind: z.enum(['NAME', 'DATE', 'TEXT']), text: z.string() })),
    note: z.string(),
  });
}
export type RingDraft = z.infer<ReturnType<typeof draftSchema>>;

/** Strukturali javob uchun JSON Schema (Claude ham, Gemini ham qabul qiladi). */
export function draftJsonSchema(options: RingOptions) {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(draftSchema(options)) as Record<string, unknown>;
  return schema;
}

const LANG: Record<Locale, string> = { uz: 'Uzbek (Latin script)', ru: 'Russian', en: 'English' };

/** Tizim ko'rsatmasi: do'kondagi aniq tanlovlar va 3D koordinatalar qoidasi. */
export function ringAiBrief(options: RingOptions, locale: Locale): string {
  const gems = options.gemstones.map((g) => {
    const sizes = EXTRA_CARATS.filter((milliCt) => extraPrice(options, { code: g.code, milliCt }) !== null).map((c) => c / 1000);
    const center = options.models.some((m) => m.gemstones.includes(g.code)) ? `center ${Math.min(...g.prices.map((p) => p.milliCt)) / 1000}-${Math.max(...g.prices.map((p) => p.milliCt)) / 1000} ct` : 'accents only';
    return `- ${g.code}: ${pick(g.name, 'en')}; ${center}; accent sizes ${sizes.join(', ')} ct`;
  });
  return [
    'You are the ring designer of a gold jewellery shop. You draw each ring from scratch for the 3D builder; you never pick a ready-made model.',
    'Fill in the JSON draft. Use only the codes below; if the customer wants something impossible, choose the closest and say so in `note`.',
    '',
    'Form:',
    '- `shape`: PLAIN = plain band without a center stone; SOLITAIRE = one center stone in prongs; HALO = center stone ringed by tiny diamonds; BEZEL = center stone in a smooth metal rim (modern, sturdy); ETERNITY = stones set all around the band.',
    `- \`pattern\`: null (smooth, polished), "girih" (Uzbek geometric ornament), "islimi" (Uzbek floral vine ornament), "hammered" (hand-hammered texture). +${DECOR_PRICES.pattern / 1000}k sum.`,
    `- \`milgrain\`: tiny bead border on the edges (vintage). \`pave\`: small diamonds along the shoulders. \`sideStones\`: two diamonds beside the center stone (needs a center stone). \`accentMetal\`: a second gold colour for the setting or edges (two-tone), or null.`,
    `Metals: ${options.metals.map((m) => `${m.code} = ${pick(m.name, 'en')}`).join(', ')}. Purity: ${options.purities.map((p) => p.value).join(' or ')}.`,
    `Size (\`sizeMm\`, inner diameter in mm): ${options.sizes[0]! / 10}-${options.sizes.at(-1)! / 10}. Typical: women 16.5-17.5, men 19-21. Unknown: 17.`,
    'Band width (`widthMm`): 2-6 mm. Delicate = 2, normal = 3, wide/men = 5-6.',
    '',
    'Gemstones (codes for `stone.code` and `extras[].code`):',
    ...gems,
    '',
    '`stone` is the center stone: null for PLAIN, required for every other shape. `carat` in carats (e.g. 0.5).',
    `\`extras\` are accent stones placed anywhere on the band, at most ${EXTRA_MAX}, only in the accent sizes listed.`,
    '- `angleDeg`: position around the ring seen from the front. 0 = top (where the center stone sits), 90 = right, -90 = left, 180 = bottom (palm side).',
    '- `across`: across the band width, -1 = one edge, 0 = middle, 1 = other edge.',
    'With a center stone keep accents at |angleDeg| >= 30. Space rows evenly (e.g. 6 stones: -100, -70, -40, 40, 70, 100). Leave `extras` empty unless the design calls for extra stones.',
    `\`engraving\` only when asked: up to ${ENGRAVING_MAX} Latin or Cyrillic letters, digits and basic punctuation; otherwise null.`,
    '',
    `Write \`title\` (2-4 words, a name for the design) and \`note\` (one or two short sentences: what you made and anything you could not do exactly; no prices) in ${LANG[locale]}.`,
  ].join('\n');
}

const nearest = (values: readonly number[], wanted: number) =>
  values.reduce((best, value) => (Math.abs(value - wanted) < Math.abs(best - wanted) ? value : best), values[0]!);

/** AI qoralamasini do'kon tanlovlariga yaqinlashtirib, to'liq va to'g'ri RingConfig qiladi. */
export function draftToConfig(options: RingOptions, draft: RingDraft): RingConfig {
  const shape = draft.shape === 'PLAIN' || draft.stone ? draft.shape : 'PLAIN';
  const model = modelForShape(options.models, shape, draft.milgrain) ?? options.models[0]!;
  const metal = (options.metals.find((m) => m.code === draft.metal)?.code ?? DEFAULT_CONFIG.metal) as RingConfig['metal'];
  const purity = nearest(options.purities.map((p) => p.value), draft.purity);
  const size = nearest(options.sizes, Math.round(((Number.isFinite(draft.sizeMm) ? draft.sizeMm : 17) * 10) / 5) * 5);
  const width = Math.min(6000, Math.max(2000, Math.round(((Number.isFinite(draft.widthMm) ? draft.widthMm : 3) * 1000) / 500) * 500));

  let stone: RingConfig['stone'] = null;
  const gem = draft.stone && options.gemstones.find((g) => g.code === draft.stone!.code);
  if (draft.stone && gem) {
    const carats = allowedCarats(model, gem);
    const milliCt = carats.length ? nearest(carats, Math.round(draft.stone.carat * 1000)) : Math.round(draft.stone.carat * 1000);
    stone = { code: gem.code, shape: draft.stone.shape, milliCt } as RingConfig['stone'];
  }
  const centered = Boolean(stone) && model.gemstones.length > 0;

  const extras: NonNullable<RingConfig['extras']> = [];
  for (const extra of draft.extras.slice(0, EXTRA_MAX)) {
    const sizes = EXTRA_CARATS.filter((milliCt) => extraPrice(options, { code: extra.code, milliCt }) !== null);
    if (!sizes.length || !Number.isFinite(extra.angleDeg)) continue;
    // −180…180 oralig'iga keltiriladi; markaziy tosh ustiga tushmasin
    let angle = ((((extra.angleDeg + 180) % 360) + 360) % 360 - 180) * (Math.PI / 180);
    if (centered && Math.abs(angle) < 0.45) angle = angle < 0 ? -0.45 : 0.45;
    const across = Number.isFinite(extra.across) ? extra.across : 0;
    extras.push({
      code: extra.code as NonNullable<RingConfig['extras']>[number]['code'],
      milliCt: nearest(sizes, Math.round(extra.carat * 1000)),
      angle: Math.max(-Math.PI, Math.min(Math.PI, angle)),
      offset: Math.max(-0.85, Math.min(0.85, across * 0.85)),
    });
  }

  const engraving = draft.engraving
    ? ringConfigSchema.shape.engraving.safeParse({ kind: draft.engraving.kind, text: draft.engraving.text.slice(0, ENGRAVING_MAX), font: ENGRAVING_FONTS[0] })
    : null;

  const style: RingConfig['style'] = {
    shape: model.gemstones.length ? shape : 'PLAIN',
    pattern: draft.pattern,
    milgrain: draft.milgrain,
    pave: draft.pave,
    sideStones: draft.sideStones && Boolean(stone),
    accent: draft.accentMetal && draft.accentMetal !== metal ? draft.accentMetal : null,
  };
  return fitConfig(options, {
    ...DEFAULT_CONFIG, model: model.slug, base: null, style, metal, purity, size, width, stone,
    engraving: engraving?.success ? engraving.data : null,
    extras,
  });
}
