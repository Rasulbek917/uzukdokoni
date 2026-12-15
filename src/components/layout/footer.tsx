import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { formatPhone } from '@/lib/phone';
import { RINGS_HREF } from '@/lib/product-kind';
import type { Navigation } from '@/server/content';
import { Logo } from './logo';

export function Footer({ nav }: { nav: Navigation }) {
  const t = useTranslations('nav');
  const { contact } = nav;
  const social = (['instagram', 'telegram', 'facebook', 'youtube'] as const).filter((key) => contact[key]);
  const columns = [
    {
      title: t('shop'),
      links: [
        { label: t('allRings'), href: RINGS_HREF },
        ...nav.categories.filter((c) => !c.child).map((c) => ({ label: c.name, href: c.href })),
        { label: t('collections'), href: '/collections' },
      ],
    },
    {
      title: t('help'),
      links: [
        { label: t('delivery'), href: '/delivery' }, { label: t('warranty'), href: '/warranty' },
        { label: t('sizeGuide'), href: '/size-guide' }, { label: t('care'), href: '/care' },
      ],
    },
    {
      title: t('company'),
      links: [
        { label: t('about'), href: '/about' }, { label: t('stores'), href: '/stores' },
        { label: t('contact'), href: '/contact' }, { label: t('privacy'), href: '/privacy' },
      ],
    },
  ];
  return (
    <footer className="mt-20 border-t border-line bg-cream md:mt-28">
      <div className="shell grid grid-cols-2 gap-x-8 gap-y-12 py-14 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr] lg:py-20">
        <div className="col-span-full lg:col-span-1">
          <Logo className="text-2xl" />
          <p className="mt-5 max-w-[34ch] text-muted">{nav.footer.text}</p>
          <a href={`tel:${contact.phone}`} className="mt-6 block w-fit font-display text-[1.75rem] tabular-nums">{formatPhone(contact.phone)}</a>
          <p className="mt-1 text-sm text-muted">{contact.hours}</p>
          {social.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {social.map((key) => <li key={key}><a href={contact[key]} target="_blank" rel="noreferrer" className="link-line capitalize">{key}</a></li>)}
            </ul>
          )}
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <p className="font-display text-xl">{column.title}</p>
            <ul className="mt-4 space-y-1">
              {column.links.map((link) => (
                <li key={link.href}><Link href={link.href} className="inline-block py-1 text-sm text-muted transition-colors hover:text-ink">{link.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="shell flex flex-wrap justify-between gap-x-8 gap-y-2 py-5 text-xs text-muted">
          <p>© {new Date().getFullYear()} ROYAL LUXURY</p>
          {nav.footer.legal && <p>{nav.footer.legal}</p>}
        </div>
      </div>
    </footer>
  );
}
