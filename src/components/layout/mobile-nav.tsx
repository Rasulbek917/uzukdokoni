'use client';
import { ChevronRight, Gem, Heart, Home, LayoutGrid, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { useHydrated, useMe } from '@/hooks/use-shop';
import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { formatPhone } from '@/lib/phone';
import { RINGS_HREF } from '@/lib/product-kind';
import type { Navigation } from '@/server/content';
import { useShop, useUi } from '@/store/shop';
import { LocaleSwitch } from './locale-switch';

const ROW = 'flex min-h-13 w-full items-center justify-between font-display text-[1.375rem]';

export function MobileMenu({ nav }: { nav: Navigation }) {
  const t = useTranslations('nav');
  const open = useUi((s) => s.menu);
  const close = useUi((s) => s.close);
  const main = [
    { label: t('allRings'), href: RINGS_HREF },
    ...nav.categories.map((c) => ({ label: c.name, href: c.href })),
    { label: t('newArrivals'), href: '/catalog?new=1' },
    { label: t('sale'), href: '/catalog?sale=1' },
  ];
  const pages = [['stores', '/stores'], ['contact', '/contact'], ['about', '/about'], ['delivery', '/delivery'], ['warranty', '/warranty'], ['sizeGuide', '/size-guide']] as const;
  return (
    <Dialog open={open} onClose={close} side="left" title={t('menu')}>
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-8" onClick={(event) => (event.target as HTMLElement).closest('a') && close()}>
        <ul>
          {main.map((item) => (
            <li key={item.href} className="border-b border-line">
              <Link href={item.href} className={ROW}>{item.label}<ChevronRight size={16} strokeWidth={1.3} className="text-muted" /></Link>
            </li>
          ))}
        </ul>
        <details className="group border-b border-line">
          <summary className={cn(ROW, 'list-none')}>{t('collections')}<ChevronRight size={16} strokeWidth={1.3} className="text-muted transition-transform duration-300 group-open:rotate-90" /></summary>
          <ul className="grid grid-cols-2 gap-x-4 pb-4">
            {nav.collections.map((item) => (
              <li key={item.slug}><Link href={`/collections/${item.slug}`} className="block py-2 text-muted">{item.name}</Link></li>
            ))}
          </ul>
        </details>
        <ul className="mt-6 grid grid-cols-2 gap-x-4">
          {pages.map(([key, href]) => <li key={href}><Link href={href} className="block py-2 text-sm">{t(key)}</Link></li>)}
        </ul>
        <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-sm">
          <a href={`tel:${nav.contact.phone}`} className="py-2 font-semibold tabular-nums">{formatPhone(nav.contact.phone)}</a>
          <Suspense><LocaleSwitch /></Suspense>
        </div>
      </div>
    </Dialog>
  );
}

export function BottomNav() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const hydrated = useHydrated();
  const wishes = useShop((s) => s.wishlist.length);
  const { data } = useMe();
  const items = [
    { href: '/', label: t('home'), icon: Home, active: pathname === '/' },
    { href: '/catalog', label: t('catalog'), icon: LayoutGrid, active: pathname.startsWith('/catalog') || pathname.startsWith('/product') },
    { href: '/custom-ring', label: t('custom'), icon: Gem, active: pathname === '/custom-ring' },
    { href: '/wishlist', label: t('wishlist'), icon: Heart, active: pathname === '/wishlist', dot: hydrated && wishes > 0 },
    { href: data?.user?.staff ? '/admin' : data?.user ? '/account' : '/login', label: t('profile'), icon: User, active: pathname.startsWith('/account') || pathname === '/login', dot: Boolean(data?.unread) },
  ];
  return (
    <>
      <div aria-hidden className="h-[calc(64px+env(safe-area-inset-bottom))] lg:hidden" />
      <nav aria-label={t('menu')} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="grid h-16 grid-cols-5">
          {items.map(({ href, label, icon: Icon, active, dot }) => {
            const className = cn('flex h-full flex-col items-center justify-center gap-1 px-0.5 text-[0.625rem] transition-colors', active ? 'font-semibold text-ink' : 'text-muted');
            const content = (
              <>
                <span className="relative">
                  <Icon size={21} strokeWidth={active ? 1.8 : 1.4} />
                  {dot && <span className="absolute -top-0.5 -right-1 h-1.5 w-1.5 rounded-full bg-gold" />}
                </span>
                <span className="max-w-full truncate">{label}</span>
              </>
            );
            // Panelning o'z ildiz sahifasi bor: unga to'liq yuklanib o'tiladi
            return (
              <li key={label} className="min-w-0">
                {href === '/admin' ? <a href={href} className={className}>{content}</a> : <Link href={href} aria-current={active ? 'page' : undefined} className={className}>{content}</Link>}
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
