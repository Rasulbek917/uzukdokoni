import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import { PageHead } from '@/components/ui/page-head';
import { Reveal } from '@/components/ui/reveal';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import type { Locale } from '@/lib/locale';
import { alternates } from '@/lib/seo';
import { getHome } from '@/server/content';

type Props = { params: Promise<{ locale: Locale }> };
export const revalidate = 300;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  return { title: t('nav.collections'), description: t('pages.collectionsLead'), alternates: alternates('/collections', locale) };
}

export default async function CollectionsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, { collections }] = await Promise.all([getTranslations(), getHome(locale)]);
  return (
    <>
      <PageHead title={t('nav.collections')} lead={t('pages.collectionsLead')} />
      <ul className="shell grid gap-x-6 gap-y-12 md:grid-cols-12 md:gap-y-20">
        {collections.map((item, index) => {
          // 7/5 va 5/7: keng va tor suratlar almashib keladi
          const wide = index % 4 === 0 || index % 4 === 3;
          return (
            <Reveal as="li" key={item.slug} index={index % 2} className={wide ? 'md:col-span-7' : 'md:col-span-5'}>
              <Link href={`/collections/${item.slug}`} className="group block">
                <div className={cn('relative aspect-[4/3] overflow-hidden bg-ivory', 'md:aspect-auto md:h-[clamp(340px,40vw,620px)]')}>
                  {item.image && <Image src={item.image} alt="" fill priority={index < 2} sizes="(min-width: 768px) 60vw, 100vw" className="object-cover object-[50%_12%] transition-transform duration-[900ms] ease-lux group-hover:scale-[1.05]" />}
                </div>
                <h2 className="mt-5 w-fit text-[2rem]"><span className="link-line">{item.name}</span></h2>
                <p className="mt-1.5 max-w-[54ch] text-muted">{item.text}</p>
              </Link>
            </Reveal>
          );
        })}
      </ul>
    </>
  );
}
