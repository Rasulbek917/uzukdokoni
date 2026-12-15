'use client';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useHydrated, useMe } from '@/hooks/use-shop';
import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { EASE } from '@/lib/motion';
import { formatPhone } from '@/lib/phone';
import { JEWEL_CATEGORIES, RINGS, RINGS_HREF } from '@/lib/product-kind';
import type { Navigation } from '@/server/content';
import { useShop, useUi } from '@/store/shop';
import { LocaleSwitch } from './locale-switch';
import { Logo } from './logo';

/** Mega menyudagi narx bo'limlari, mln so'm */
const PRICES = [5, 10, 20] as const;

export function Header({ nav }: { nav: Navigation }) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const [compact, setCompact] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const open = useUi((s) => s.open);
  const { data } = useMe();

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 8 && y > 120) return;
      setCompact(y > 120 && y > last);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const [path, setPath] = useState(pathname);
  if (path !== pathname) {
    setPath(pathname);
    setMenu(null);
  }
  const show = useCallback((key: string | null, delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMenu(key), delay);
  }, []);

  // Uzuk turlari «Uzuklar» panelida ham bor: qatorga faqat keng ekranda chiqadi
  const items: { key: string; label: string; href: string; panel: boolean; wide?: boolean }[] = [
    { key: 'collections', label: t('collections'), href: '/collections', panel: true },
    { key: 'rings', label: t('rings'), href: RINGS_HREF, panel: true },
    ...nav.categories.filter((c) => c.inNav).map((c) => ({ key: c.slug, label: c.name, href: c.href, panel: !c.external, wide: !JEWEL_CATEGORIES.includes(c.slug) })),
    { key: 'new', label: t('newArrivals'), href: '/catalog?new=1', panel: false },
    { key: 'sale', label: t('sale'), href: '/catalog?sale=1', panel: false },
    { key: 'custom', label: t('custom'), href: '/custom-ring', panel: false },
    { key: 'about', label: t('about'), href: '/about', panel: false },
  ];
  const small = compact && !menu;
  // Yopishqoq bloklar (`--head`) sarlavhaning hozirgi balandligiga ergashadi
  useEffect(() => {
    document.documentElement.toggleAttribute('data-compact', small);
  }, [small]);

  return (
    <>
      <a href="#main" className="fixed top-2 left-2 z-[60] -translate-y-20 bg-ink px-4 py-2 text-white focus:translate-y-0">{t('skip')}</a>
      {/* Sarlavha fixed: qisqarganda sahifa sakramaydi */}
      <div aria-hidden className="h-[104px] lg:h-[168px]" />
      <header
        className={cn('fixed inset-x-0 top-0 z-40 bg-white transition-transform duration-[450ms] ease-lux', small ? '-translate-y-10' : 'translate-y-0')}
        onMouseLeave={() => show(null, 180)}
        onKeyDown={(event) => event.key === 'Escape' && setMenu(null)}
      >
        <div className="h-10 border-b border-line bg-cream text-xs">
          <div className="shell grid h-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 lg:grid-cols-[1fr_auto_1fr]">
            <nav aria-label={t('company')} className="hidden gap-6 lg:flex">
              <Link href="/stores" className="link-line">{t('stores')}</Link>
              <Link href="/contact" className="link-line">{t('contact')}</Link>
            </nav>
            <Announcement items={nav.promotions} />
            <div className="flex items-center justify-end gap-5">
              <Suspense><LocaleSwitch /></Suspense>
              <a href={`tel:${nav.contact.phone}`} className="link-line hidden tabular-nums lg:inline">{formatPhone(nav.contact.phone)}</a>
            </div>
          </div>
        </div>

        <div className={cn('border-b border-line lg:border-0')}>
          <div className={cn('shell grid h-16 grid-cols-[1fr_auto_1fr] items-center transition-[height] duration-[450ms] ease-lux', small ? 'lg:h-[68px]' : 'lg:h-20')}>
            <div className="-ml-2.5 flex items-center lg:ml-0">
              <button type="button" className="icon-btn lg:hidden" onClick={() => open('menu')} aria-label={t('menu')}><Menu size={22} strokeWidth={1.4} /></button>
              <button type="button" className="icon-btn lg:hidden" onClick={() => open('search')} aria-label={t('search')}><Search size={20} strokeWidth={1.4} /></button>
              <button type="button" onClick={() => open('search')} className="hidden h-11 w-56 items-center gap-3 border-b border-line-strong text-[0.8125rem] text-muted transition-colors duration-200 hover:border-ink hover:text-ink lg:flex">
                <Search size={17} strokeWidth={1.4} />{t('search')}
              </button>
            </div>
            <Link href="/" aria-label="ROYAL LUXURY" className="py-2">
              <Logo className={cn('text-[1.0625rem] transition-[font-size] duration-[450ms] ease-lux xs:text-[1.3125rem]', small ? 'lg:text-[1.625rem]' : 'lg:text-[2rem]')} />
            </Link>
            <div className="-mr-2.5 flex items-center justify-end">
              {data?.user?.staff ? (
                // Panelning ildiz qolipi boshqa: sahifa to'liq yuklanadi
                // eslint-disable-next-line @next/next/no-html-link-for-pages
                <a href="/admin" className="icon-btn max-lg:hidden" aria-label={t('admin')}><User size={20} strokeWidth={1.4} /></a>
              ) : (
                <Link href={data?.user ? '/account' : '/login'} className="icon-btn max-lg:hidden" aria-label={t('account')}><User size={20} strokeWidth={1.4} /></Link>
              )}
              <WishLink label={t('wishlist')} />
              <CartButton label={t('cart')} />
            </div>
          </div>
        </div>

        <nav aria-label={t('catalog')} className="hidden border-b border-line lg:block">
          <ul className="shell flex h-12 items-center justify-center gap-[clamp(0.875rem,1.8vw,2.25rem)]">
            {items.map((item) => (
              <li key={item.key} className={cn('h-full items-center', item.wide ? 'hidden min-[1800px]:flex' : 'flex')} onMouseEnter={() => show(item.panel ? item.key : null, menu ? 60 : 130)}>
                <Link href={item.href} className="link-line caps text-[0.625rem] whitespace-nowrap xl:text-[0.6875rem] 2xl:text-xs" onClick={() => show(null, 0)}>{item.label}</Link>
                {item.panel && (
                  <button type="button" aria-label={`${item.label}: ${t('menu')}`} aria-expanded={menu === item.key} onClick={() => show(menu === item.key ? null : item.key, 0)} className="-mr-1 grid h-8 w-5 place-items-center">
                    <ChevronDown size={12} strokeWidth={1.6} className={cn('transition-transform duration-300 ease-lux', menu === item.key && 'rotate-180')} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <AnimatePresence>
          {menu && (
            <motion.div
              key="panel"
              className="absolute inset-x-0 top-full hidden overflow-hidden border-b border-line bg-white lg:block"
              initial={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
              animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
              exit={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
              transition={{ duration: 0.32, ease: EASE }}
              onMouseEnter={() => clearTimeout(timer.current)}
              onClick={(event) => (event.target as HTMLElement).closest('a') && setMenu(null)}
            >
              <MegaPanel key={menu} menu={menu} nav={nav} />
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}

function MegaPanel({ menu, nav }: { menu: string; nav: Navigation }) {
  const t = useTranslations('nav');
  const c = useTranslations('catalog');
  const [hovered, setHovered] = useState<string | null>(null);
  if (menu === 'collections') {
    const image = nav.collections.find((item) => item.slug === hovered)?.image ?? nav.collections[0]?.image;
    return (
      <div className="shell grid animate-fade grid-cols-[1fr_340px] gap-16 py-10">
        <ul className="grid grid-cols-3 content-start gap-x-10 gap-y-7">
          {nav.collections.map((item) => (
            <li key={item.slug}>
              <Link href={`/collections/${item.slug}`} className="group block" onMouseEnter={() => setHovered(item.slug)}>
                <span className="link-line font-display text-2xl">{item.name}</span>
                <span className="mt-1 block text-[0.8125rem] text-muted">{item.tagline}</span>
              </Link>
            </li>
          ))}
          <li className="self-center"><Link href="/collections" className="link-line text-[0.8125rem] font-semibold">{t('allCollections')}</Link></li>
        </ul>
        <PanelImage src={image} />
      </div>
    );
  }
  const category = nav.categories.find((item) => item.slug === menu);
  const base = `category=${category?.slug ?? RINGS}&`;
  const picture = (slug: string) => nav.categories.find((item) => item.slug === slug)?.image;
  const image = picture(hovered ?? menu) ?? picture('unashtiruv') ?? nav.categories[0]?.image;
  const metal = { YELLOW: 'yellow', WHITE: 'white', ROSE: 'rose', TWO_TONE: 'twoTone' } as const;
  const prices = [
    { label: t('priceUnder', { value: PRICES[0] }), query: `priceMax=${PRICES[0] * 1e6}` },
    ...PRICES.slice(1).map((to, i) => ({ label: t('priceRange', { from: PRICES[i]!, to }), query: `priceMin=${PRICES[i]! * 1e6}&priceMax=${to * 1e6}` })),
    { label: t('priceOver', { value: PRICES[2] }), query: `priceMin=${PRICES[2] * 1e6}` },
  ];
  return (
    <div className="shell grid animate-fade grid-cols-[repeat(4,1fr)_320px] gap-10 py-10">
      {category ? (
        <Column title={t('byCollection')} links={nav.collections.map((item) => ({ label: item.name, href: `/catalog?${base}collection=${item.slug}` }))} />
      ) : (
        <Column title={t('byCategory')} onHover={setHovered} links={nav.categories.filter((item) => !JEWEL_CATEGORIES.includes(item.slug)).map((item) => ({ key: item.slug, label: item.name, href: item.href }))} />
      )}
      <Column title={t('byMetal')} links={nav.metals.map((code) => ({ label: c(metal[code]), href: `/catalog?${base}metal=${code}` }))} />
      <Column title={t('byStone')} links={[...nav.stones.map((s) => ({ label: s.name, href: `/catalog?${base}stone=${s.code}` })), { label: c('noStone'), href: `/catalog?${base}stone=NONE` }]} />
      <Column title={t('byPrice')} links={prices.map((p) => ({ label: p.label, href: `/catalog?${base}${p.query}` }))}>
        <Link href={category ? category.href : RINGS_HREF} className="link-line mt-6 inline-block text-[0.8125rem] font-semibold">{category ? category.name : t('allRings')}</Link>
      </Column>
      <PanelImage src={image} />
    </div>
  );
}

function Column({ title, links, onHover, children }: { title: string; links: { key?: string; label: string; href: string }[]; onHover?: (key: string | null) => void; children?: ReactNode }) {
  return (
    <div>
      <p className="font-display text-xl">{title}</p>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.href} onMouseEnter={() => onHover?.(link.key ?? null)}>
            <Link href={link.href} className="link-line text-sm text-muted transition-colors hover:text-ink">{link.label}</Link>
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}

function PanelImage({ src }: { src: string | null | undefined }) {
  return (
    <div className="relative aspect-[5/4] overflow-hidden bg-ivory">
      <AnimatePresence initial={false}>
        {src && (
          <motion.div key={src} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
            <Image src={src} alt="" fill sizes="340px" className="object-cover" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Announcement({ items }: { items: Navigation['promotions'] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (items.length < 2) return;
    const id = setInterval(() => setIndex((value) => (value + 1) % items.length), 6000);
    return () => clearInterval(id);
  }, [items.length]);
  const item = items[index % Math.max(1, items.length)];
  if (!item) return <span />;
  return (
    <p key={item.id} className="min-w-0 animate-fade truncate lg:text-center">
      {item.href ? <Link href={item.href} className="link-line">{item.text}</Link> : item.text}
    </p>
  );
}

function Count({ value }: { value: number }) {
  if (!value) return null;
  return (
    <span key={value} className="absolute top-1 right-0.5 grid h-[17px] min-w-[17px] animate-beat place-items-center rounded-full bg-ink px-1 text-[0.625rem] leading-none font-bold text-white tabular-nums">
      {value}
    </span>
  );
}

function WishLink({ label }: { label: string }) {
  const hydrated = useHydrated();
  const count = useShop((s) => s.wishlist.length);
  return (
    <Link href="/wishlist" className="icon-btn relative max-xs:hidden" aria-label={hydrated && count ? `${label}: ${count}` : label}>
      <Heart size={20} strokeWidth={1.4} />
      {hydrated && <Count value={count} />}
    </Link>
  );
}

function CartButton({ label }: { label: string }) {
  const hydrated = useHydrated();
  const open = useUi((s) => s.open);
  const count = useShop((s) => s.items.reduce((sum, item) => sum + item.quantity, 0));
  return (
    <button type="button" onClick={() => open('cart')} className="icon-btn relative" aria-label={hydrated && count ? `${label}: ${count}` : label}>
      <ShoppingBag size={20} strokeWidth={1.4} />
      {hydrated && <Count value={count} />}
    </button>
  );
}
