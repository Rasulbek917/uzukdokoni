import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import { Reveal } from '@/components/ui/reveal';
import { RichText } from '@/components/ui/rich-text';
import { Link } from '@/i18n/routing';
import { pick, type Locale } from '@/lib/locale';
import { alternates } from '@/lib/seo';
import { getSettings } from '@/server/settings';

type Props = { params: Promise<{ locale: Locale }> };
export const revalidate = 300;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const [t, { about }] = await Promise.all([getTranslations({ locale, namespace: 'nav' }), getSettings()]);
  return { title: t('about'), description: pick(about.lead, locale), alternates: alternates('/about', locale) };
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, { about }] = await Promise.all([getTranslations('nav'), getSettings()]);
  return (
    <>
      <section className="bg-cream">
        <div className="shell grid items-end gap-x-16 gap-y-8 pt-12 md:pt-20 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <h1 className="max-w-[14ch] text-[2.75rem] md:text-[5rem]">{pick(about.title, locale)}</h1>
          <p className="max-w-[46ch] text-base text-muted md:text-lg">{pick(about.lead, locale)}</p>
        </div>
        {about.image && (
          <div className="shell mt-10 md:mt-16">
            <div className="relative h-[clamp(280px,48vw,680px)] overflow-hidden"><Image src={about.image} alt="" fill priority sizes="100vw" className="object-cover" /></div>
          </div>
        )}
      </section>
      <div className="shell mt-14 grid gap-x-16 gap-y-12 md:mt-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Reveal><p className="font-display text-3xl text-gold-dark md:text-4xl">ROYAL LUXURY</p></Reveal>
        <Reveal index={1}>
          <RichText text={pick(about.body, locale)} />
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/collections" className="btn btn-solid">{t('allCollections')}</Link>
            <Link href="/custom-ring" className="btn btn-line">{t('custom')}</Link>
          </div>
        </Reveal>
      </div>
    </>
  );
}
