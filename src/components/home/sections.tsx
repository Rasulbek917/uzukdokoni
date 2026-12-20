import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { SectionHead } from '@/components/ui/bits';
import { Reveal } from '@/components/ui/reveal';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import type { HomeData } from '@/server/content';

/** Birinchi ikkitasi yirik, qolganlari 3–5 tadan qatorlarga teng bo'linadi: nechta bo'lmasin, bo'sh joy qolmaydi. */
function rowSizes(count: number): number[] {
  if (count <= 4) return Array.from({ length: count }, () => count);
  const rest = count - 2;
  const rows = Math.ceil(rest / 5);
  const sizes = Array.from({ length: rows }, (_, row) => Math.floor((rest + row) / rows));
  return [2, 2, ...sizes.flatMap((size) => Array.from({ length: size }, () => size))];
}

export function Categories({ items }: { items: HomeData['categories'] }) {
  const t = useTranslations('home');
  const sizes = rowSizes(items.length);
  return (
    <section className="shell">
      <h2 className="sr-only">{t('categories')}</h2>
      <ul className="flex flex-wrap gap-x-3 gap-y-7 md:gap-x-5 md:gap-y-10">
        {items.map((item, index) => {
          const size = sizes[index]!;
          const wide = index === items.length - 1 && items.length % 2 === 1;
          return (
            <Reveal as="li" key={item.slug} index={index} className={cn(wide ? 'max-md:w-full' : 'max-md:w-[calc(50%-0.375rem)]', WIDTHS[size])}>
              <Link href={item.href} className="group block">
                <div className={cn('relative overflow-hidden bg-ivory', wide ? 'aspect-[16/10]' : 'aspect-square', size === 2 ? 'md:aspect-[16/10]' : size === 3 ? 'md:aspect-square' : 'md:aspect-[4/5]')}>
                  {item.image && (
                    <Image
                      src={item.image} alt="" fill sizes={`(min-width: 768px) ${Math.round(100 / size)}vw, ${wide ? 100 : 50}vw`}
                      className="object-cover object-[50%_38%] transition-transform duration-[900ms] ease-lux group-hover:scale-[1.05]"
                    />
                  )}
                </div>
                <h3 className={cn('mt-3.5 w-fit text-[1.25rem] md:mt-4', size === 2 ? 'md:text-[1.625rem]' : 'md:text-[1.375rem]')}><span className="link-line">{item.name}</span></h3>
              </Link>
            </Reveal>
          );
        })}
      </ul>
    </section>
  );
}
const WIDTHS: Record<number, string> = {
  1: 'md:w-full', 2: 'md:w-[calc((100%-1.26rem)/2)]', 3: 'md:w-[calc((100%-2.51rem)/3)]', 4: 'md:w-[calc((100%-3.76rem)/4)]', 5: 'md:w-[calc((100%-5.01rem)/5)]',
};

export function ConfiguratorTeaser({ models }: { models: HomeData['models'] }) {
  const t = useTranslations('home');
  return (
    <section className="bg-cream py-16 md:py-24">
      <div className="shell grid items-center gap-x-16 gap-y-10 lg:grid-cols-[5fr_7fr]">
        <Reveal>
          <h2 className="text-[2.5rem] md:text-[3.5rem]">{t('configTitle')}</h2>
          <p className="mt-5 max-w-[46ch] text-muted md:text-base">{t('configText')}</p>
          <Link href="/custom-ring" className="btn btn-solid mt-8">{t('configButton')}</Link>
        </Reveal>
        <ul aria-label={t('configModels')} className="grid grid-cols-3 gap-x-2 gap-y-6 sm:grid-cols-4">
          {models.map((model, index) => (
            <Reveal as="li" key={model.slug} index={index} className={cn(index >= 6 && 'max-sm:hidden')}>
              <Link href={`/custom-ring?model=${model.slug}`} className="group block text-center">
                <div className="relative aspect-square overflow-hidden">
                  {model.image && <Image src={model.image} alt="" fill sizes="(min-width: 1024px) 14vw, 33vw" className="object-cover transition-transform duration-[600ms] ease-lux group-hover:scale-[1.06]" />}
                </div>
                <span className="link-line mt-1 font-display text-xl">{model.name}</span>
              </Link>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Bitta katta kolleksiya va yonida qolganlari ro'yxat bo'lib. */
export function Collections({ items }: { items: HomeData['collections'] }) {
  const t = useTranslations('home');
  const [lead, ...rest] = items;
  if (!lead) return null;
  return (
    <section className="shell">
      <SectionHead title={t('collections')} href="/collections" action={t('viewAll')} />
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
        <Reveal>
          <Link href={`/collections/${lead.slug}`} className="group block">
            <div className="relative aspect-[4/5] overflow-hidden bg-ivory sm:aspect-[5/4] lg:aspect-[4/5]">
              {lead.image && <Image src={lead.image} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover transition-transform duration-[1000ms] ease-lux group-hover:scale-[1.04]" />}
            </div>
            <h3 className="mt-5 w-fit text-[2rem]"><span className="link-line">{lead.name}</span></h3>
            <p className="mt-1.5 max-w-[50ch] text-muted">{lead.text}</p>
          </Link>
        </Reveal>
        <ul className="flex flex-col border-t border-line lg:justify-between">
          {rest.map((item, index) => (
            <Reveal as="li" key={item.slug} index={index} className="border-b border-line lg:flex-1">
              <Link href={`/collections/${item.slug}`} className="group flex h-full items-center gap-5 py-4">
                <div className="min-w-0 flex-1 transition-transform duration-[450ms] ease-lux can-hover:group-hover:translate-x-2">
                  <h3 className="text-[1.5rem] md:text-[1.75rem]">{item.name}</h3>
                  <p className="mt-1 text-sm text-muted">{item.tagline}</p>
                </div>
                <div className="relative h-20 w-24 shrink-0 overflow-hidden bg-ivory md:h-24 md:w-32">
                  {item.image && <Image src={item.image} alt="" fill sizes="160px" className="object-cover transition-transform duration-[700ms] ease-lux group-hover:scale-[1.07]" />}
                </div>
              </Link>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Services() {
  const t = useTranslations('home');
  return (
    <section className="shell">
      <ul className="grid gap-x-12 gap-y-8 border-y border-line py-12 md:grid-cols-3 md:py-14">
        {([1, 2, 3] as const).map((n) => (
          <Reveal as="li" key={n} index={n - 1}>
            <h3 className="text-[1.625rem]">{t(`service${n}`)}</h3>
            <p className="mt-2 max-w-[40ch] text-muted">{t(`service${n}Text`)}</p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
