import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PageHead } from '@/components/ui/page-head';
import { RichText } from '@/components/ui/rich-text';
import { SizeCalculator } from '@/components/ui/size-calculator';
import { Link } from '@/i18n/routing';
import { INFO_PAGES, type InfoPage } from '@/lib/info-defaults';
import { LOCALES, pick, type Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { formatPhone } from '@/lib/phone';
import { alternates } from '@/lib/seo';
import { getSettings } from '@/server/settings';

type Props = { params: Promise<{ locale: Locale; page: string }> };
export const revalidate = 300;
export const dynamicParams = false;
export const generateStaticParams = () => LOCALES.flatMap((locale) => INFO_PAGES.map((page) => ({ locale, page })));

const TITLES = { delivery: 'delivery', warranty: 'warranty', 'size-guide': 'sizeGuide', care: 'care', privacy: 'privacy' } as const satisfies Record<InfoPage, string>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, page } = await params;
  if (!(page in TITLES)) return {};
  const t = await getTranslations({ locale, namespace: 'nav' });
  return { title: t(TITLES[page as InfoPage]), alternates: alternates(`/${page}`, locale) };
}

export default async function InfoPageView({ params }: Props) {
  const { locale, page } = await params;
  setRequestLocale(locale);
  if (!(page in TITLES)) notFound();
  const [t, p, { info, delivery, configurator, contact }] = await Promise.all([getTranslations('nav'), getTranslations('pages'), getSettings()]);
  const values: Record<string, string> = {
    courierDays: pick(delivery.courierDays, locale), regionalDays: pick(delivery.regionalDays, locale), productionDays: pick(configurator.productionDays, locale),
    courierPrice: formatPrice(delivery.courierPrice, locale), regionalPrice: formatPrice(delivery.regionalPrice, locale), freeFrom: formatPrice(delivery.freeFrom, locale),
  };
  const text = pick(info[page as InfoPage], locale).replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
  return (
    <>
      <PageHead title={t(TITLES[page as InfoPage])} />
      <div className="shell grid gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,7fr)_minmax(280px,5fr)]">
        <RichText text={text} />
        <aside>
          {page === 'size-guide' && <SizeCalculator />}
          {page !== 'size-guide' && (
            <div className="border-t border-line pt-6 lg:sticky lg:top-28 lg:max-w-sm">
              <h2 className="text-2xl">{p('question')}</h2>
              <a href={`tel:${contact.phone}`} className="mt-3 block font-display text-3xl tabular-nums">{formatPhone(contact.phone)}</a>
              <p className="mt-1 text-sm text-muted">{pick(contact.hours, locale)}</p>
              <ul className="mt-7 border-t border-line text-sm">
                {INFO_PAGES.filter((item) => item !== page).map((item) => <li key={item} className="border-b border-line"><Link href={`/${item}`} className="block py-3.5 hover:text-gold-dark">{t(TITLES[item])}</Link></li>)}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
