'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { usePathname, useRouter } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { LOCALES } from '@/lib/locale';

export function LocaleSwitch() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const t = useTranslations('nav');
  return (
    <div role="group" aria-label={t('language')} className="-mr-1.5 flex items-center lg:mr-0">
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={code === locale}
          onClick={() => code !== locale && router.replace(`${pathname}${params.size ? `?${params}` : ''}`, { locale: code, scroll: false })}
          className={cn('h-10 min-w-8 px-1.5 text-xs font-semibold uppercase transition-colors', code === locale ? 'text-ink' : 'text-muted hover:text-ink')}
        >
          {code}
        </button>
      ))}
    </div>
  );
}
