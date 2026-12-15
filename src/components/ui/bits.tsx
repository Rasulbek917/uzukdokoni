import { useLocale, useTranslations } from 'next-intl';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import type { Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';

export function Price({ value, old, className, size = 'md' }: { value: number; old?: number | null; className?: string; size?: 'md' | 'lg' }) {
  const locale = useLocale() as Locale;
  const t = useTranslations('card');
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-2.5', className)}>
      <span className={cn('font-semibold tabular-nums', size === 'lg' ? 'text-2xl' : 'text-[0.9375rem]')}>{formatPrice(value, locale)}</span>
      {old && old > value && (
        <s className={cn('text-muted tabular-nums', size === 'lg' ? 'text-base' : 'text-[0.8125rem]')}>
          <span className="sr-only">{t('old')}: </span>
          {formatPrice(old, locale)}
        </s>
      )}
    </p>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  const t = useTranslations('nav');
  return (
    <nav aria-label="Breadcrumb" className="text-[0.8125rem] text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        {[{ label: t('home'), href: '/' }, ...items].map((item, index, all) => (
          <li key={item.label} className="flex items-center gap-1.5">
            {index > 0 && <ChevronRight size={13} strokeWidth={1.4} aria-hidden />}
            {item.href && index < all.length - 1 ? (
              <Link href={item.href} className="link-line hover:text-ink">{item.label}</Link>
            ) : (
              <span aria-current="page" className="text-ink">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function SectionHead({ title, href, action, text, className }: { title: string; href?: string; action?: string; text?: string; className?: string }) {
  return (
    <div className={cn('mb-7 flex items-end justify-between gap-6 md:mb-10', className)}>
      <div>
        <h2 className="text-[2rem] md:text-[2.75rem]">{title}</h2>
        {text && <p className="mt-3 max-w-[52ch] text-muted">{text}</p>}
      </div>
      {href && action && (
        <Link href={href} className="link-line shrink-0 text-[0.8125rem] font-semibold">{action}</Link>
      )}
    </div>
  );
}

export function Empty({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center md:py-24">
      <svg width="64" height="76" viewBox="0 0 64 76" fill="none" stroke="var(--color-champagne)" strokeWidth="1.2" aria-hidden>
        <circle cx="32" cy="50" r="24" />
        <circle cx="32" cy="50" r="20.5" />
        <path d="m22 8 4-6h12l4 6-10 16L22 8Zm0 0h20M26 2l6 22 6-22" strokeLinejoin="round" />
      </svg>
      <h2 className="mt-6 text-[1.75rem]">{title}</h2>
      {text && <p className="mt-2.5 text-muted">{text}</p>}
      {children && <div className="mt-7 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

export function MetalSwatch({ hex, accent, size = 14 }: { hex: string; accent?: string | null; size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-block shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgb(25_25_25/0.16)]"
      style={{ width: size, height: size, background: accent ? `linear-gradient(135deg, ${hex} 50%, ${accent} 50%)` : hex }}
    />
  );
}
