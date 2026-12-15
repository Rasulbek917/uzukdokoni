'use client';
import { useQueryClient } from '@tanstack/react-query';
import { signOut } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { useShop } from '@/store/shop';

export function AccountNav({ unread, staff }: { unread: number; staff: boolean }) {
  const t = useTranslations('account');
  const nav = useTranslations('nav');
  const path = usePathname();
  const router = useRouter();
  const client = useQueryClient();
  const [leaving, setLeaving] = useState(false);
  const links = [
    { href: '/account', label: t('orders') }, { href: '/account/designs', label: t('designs') }, { href: '/account/addresses', label: t('addresses') },
    { href: '/account/notifications', label: t('notifications'), count: unread }, { href: '/account/profile', label: t('profile') },
  ];
  const item = 'flex items-center gap-2 whitespace-nowrap py-2.5 text-sm transition-colors duration-200';
  return (
    <nav aria-label={nav('account')} className="no-scrollbar -mx-5 overflow-x-auto border-b border-line px-5 lg:mx-0 lg:overflow-visible lg:border-0 lg:px-0">
      <ul className="flex gap-6 lg:flex-col lg:gap-0">
        {links.map(({ href, label, count }) => (
          <li key={href}>
            <Link href={href} aria-current={path === href ? 'page' : undefined} className={cn(item, path === href ? 'font-semibold text-ink max-lg:shadow-[inset_0_-2px_0_var(--color-gold-dark)]' : 'text-muted hover:text-ink')}>
              {label}{Boolean(count) && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold-dark px-1 text-[0.6875rem] text-white tabular-nums">{count}</span>}
            </Link>
          </li>
        ))}
        <li><Link href="/wishlist" className={cn(item, 'text-muted hover:text-ink')}>{nav('wishlist')}</Link></li>
        {staff && <li><a href="/admin" className={cn(item, 'text-gold-dark')}>{nav('admin')}</a></li>}
        <li className="lg:mt-4 lg:border-t lg:border-line lg:pt-4">
          <button
            type="button" disabled={leaving} className={cn(item, 'text-muted hover:text-ink')}
            onClick={async () => {
              setLeaving(true);
              await signOut({ redirect: false });
              // Umumiy qurilmada keyingi odam oldingi mijozning ro'yxatini ko'rmasin
              client.setQueryData(['me'], { user: null });
              useShop.setState({ items: [], coupon: null, wishlist: [], recent: [], searches: [], syncedFor: null });
              client.removeQueries({ queryKey: ['addresses'] });
              router.replace('/');
              router.refresh();
            }}
          >
            {t('logout')}
          </button>
        </li>
      </ul>
    </nav>
  );
}
