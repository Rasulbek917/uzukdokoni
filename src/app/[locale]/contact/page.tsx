import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHead } from '@/components/ui/page-head';
import { StoreList } from '@/components/ui/store-list';
import { pick, type Locale } from '@/lib/locale';
import { formatPhone } from '@/lib/phone';
import { alternates } from '@/lib/seo';
import { getStores } from '@/server/content';
import { getSettings } from '@/server/settings';

type Props = { params: Promise<{ locale: Locale }> };
export const revalidate = 300;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  return { title: t('nav.contact'), description: t('pages.contactLead'), alternates: alternates('/contact', locale) };
}

const SOCIALS = { telegram: 'Telegram', instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube' } as const;

export default async function ContactPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, { contact }, stores] = await Promise.all([getTranslations(), getSettings(), getStores(locale)]);
  const socials = (Object.keys(SOCIALS) as (keyof typeof SOCIALS)[]).filter((key) => contact[key]);
  return (
    <>
      <PageHead title={t('nav.contact')} lead={t('pages.contactLead')} />
      <section className="shell mb-16 grid gap-x-16 gap-y-8 md:mb-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          <a href={`tel:${contact.phone}`} className="font-display text-[2.25rem] leading-tight whitespace-nowrap tabular-nums transition-colors duration-200 hover:text-gold-dark md:text-[4.5rem]">{formatPhone(contact.phone)}</a>
          <p className="mt-2 text-muted">{pick(contact.hours, locale)}</p>
        </div>
        <dl className="space-y-5 self-end">
          {contact.email && <div><dt className="text-sm text-muted">{t('pages.email')}</dt><dd><a href={`mailto:${contact.email}`} className="link-line">{contact.email}</a></dd></div>}
          {socials.length > 0 && <div><dt className="text-sm text-muted">{t('pages.social')}</dt><dd className="mt-1 flex flex-wrap gap-6">{socials.map((key) => <a key={key} href={contact[key]} target="_blank" rel="noopener noreferrer" className="link-line font-semibold">{SOCIALS[key]}</a>)}</dd></div>}
        </dl>
      </section>
      <section className="shell">
        <h2 className="mb-7 text-[2rem] md:text-[2.75rem]">{t('nav.stores')}</h2>
        <StoreList stores={stores} />
      </section>
    </>
  );
}
