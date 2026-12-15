import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Configurator } from '@/components/configurator/configurator';
import { pick, type Locale } from '@/lib/locale';
import { DEFAULT_CONFIG, fitConfig, quoteRing, ringConfigSchema } from '@/lib/ring-config';
import { alternates } from '@/lib/seo';
import { db } from '@/server/db';
import { getRingOptions } from '@/server/ring-options';
import { getSettings } from '@/server/settings';

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ design?: string; model?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'custom' });
  return { title: t('title'), description: t('lead'), alternates: alternates('/custom-ring', locale) };
}

export default async function CustomRingPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [{ design, model }, options, settings] = await Promise.all([searchParams, getRingOptions(), getSettings()]);
  const saved = typeof design === 'string' ? await db.savedRingDesign.findUnique({ where: { shareCode: design }, include: { configuration: true } }) : null;
  const parsed = ringConfigSchema.safeParse(saved?.configuration.config);
  let initial = fitConfig(options, parsed.success ? parsed.data : { ...DEFAULT_CONFIG, model: typeof model === 'string' ? model : DEFAULT_CONFIG.model });
  // Admin metall, proba yoki o'lchamni o'chirgan bo'lsa, mavjud birinchisi olinadi
  if (!quoteRing(options, initial))
    initial = {
      ...initial,
      metal: options.metals.some((m) => m.code === initial.metal) ? initial.metal : (options.metals[0]!.code as typeof initial.metal),
      purity: options.purities.some((p) => p.value === initial.purity) ? initial.purity : options.purities[0]!.value,
      size: options.sizes.includes(initial.size) ? initial.size : options.sizes[0]!,
    };
  return <Configurator options={options} initial={initial} productionDays={pick(settings.configurator.productionDays, locale)} missing={Boolean(design) && !parsed.success} />;
}
