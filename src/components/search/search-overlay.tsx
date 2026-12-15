'use client';
import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Price } from '@/components/ui/bits';
import { Dialog } from '@/components/ui/dialog';
import { useHydrated } from '@/hooks/use-shop';
import { Link, useRouter } from '@/i18n/routing';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { ProductCard } from '@/lib/types';
import { useShop, useUi } from '@/store/shop';

interface Result {
  popular: string[];
  products: ProductCard[];
  links: { label: string; href: string }[];
  total: number;
}

export function SearchOverlay() {
  const t = useTranslations('search');
  const open = useUi((s) => s.search);
  const close = useUi((s) => s.close);
  return (
    <Dialog open={open} onClose={close} side="full" title={t('placeholder')} bare>
      <SearchBody close={close} />
    </Dialog>
  );
}

function SearchBody({ close }: { close: () => void }) {
  const t = useTranslations('search');
  const nav = useTranslations('nav');
  const locale = useLocale();
  const router = useRouter();
  const hydrated = useHydrated();
  const history = useShop((s) => s.searches);
  const remember = useShop((s) => s.search);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(-1);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    const id = setTimeout(() => {
      setQuery(text.trim());
      setCursor(-1);
    }, 220);
    return () => clearTimeout(id);
  }, [text]);

  const { data, isFetching } = useQuery({
    queryKey: ['search', locale, query],
    queryFn: ({ signal }) => api<Result>(`/api/search?locale=${locale}&q=${encodeURIComponent(query)}`, { signal }),
    placeholderData: (previous) => previous,
    staleTime: 60_000,
  });
  const catalog = `/catalog?q=${encodeURIComponent(query)}`;
  const options = query ? [...(data?.links.map((link) => link.href) ?? []), ...(data?.products.map((p) => `/product/${p.slug}`) ?? [])] : [];

  const leave = () => {
    if (query) remember(query);
    close();
  };
  const submit = () => {
    const value = text.trim();
    const target = cursor >= 0 ? options[cursor] : value && `/catalog?q=${encodeURIComponent(value)}`;
    if (!target) return;
    if (value) remember(value);
    close();
    router.push(target);
  };

  return (
    <div className="flex h-full flex-col">
      <form
        role="search"
        className="shell flex shrink-0 items-center gap-4 border-b border-line py-3 md:py-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Search size={22} strokeWidth={1.3} className="shrink-0" aria-hidden />
        <input
          ref={input} value={text} maxLength={80} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false}
          role="combobox" aria-expanded={options.length > 0} aria-controls="search-results" aria-activedescendant={cursor >= 0 ? `search-${cursor}` : undefined}
          aria-label={t('placeholder')} placeholder={t('placeholder')}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if ((event.key !== 'ArrowDown' && event.key !== 'ArrowUp') || !options.length) return;
            event.preventDefault();
            const next = cursor + (event.key === 'ArrowDown' ? 1 : -1);
            const value = next >= options.length ? -1 : next < -1 ? options.length - 1 : next;
            setCursor(value);
            document.getElementById(`search-${value}`)?.scrollIntoView({ block: 'nearest' });
          }}
          className="h-12 min-w-0 flex-1 bg-transparent font-display text-[1.375rem] outline-none md:text-[2rem]"
        />
        <button type="button" className="icon-btn -mr-2.5" onClick={close} aria-label={nav('close')}><X size={22} strokeWidth={1.3} /></button>
      </form>

      <div className="shell flex-1 overflow-y-auto overscroll-contain py-8 md:py-12">
        {!query ? (
          <div className="grid gap-10 md:grid-cols-2 lg:max-w-4xl">
            {hydrated && history.length > 0 && (
              <Group title={t('history')} action={<button type="button" onClick={() => remember(null)} className="link-line text-xs text-muted">{t('clearHistory')}</button>}>
                <ul>{history.map((item) => <li key={item}><button type="button" onClick={() => setText(item)} className="py-1.5 text-left text-base hover:text-gold-dark">{item}</button></li>)}</ul>
              </Group>
            )}
            {Boolean(data?.popular.length) && (
              <Group title={t('popular')}>
                <ul className="flex flex-wrap gap-2">{data!.popular.map((item) => <li key={item}><button type="button" onClick={() => setText(item)} className="choice">{item}</button></li>)}</ul>
              </Group>
            )}
          </div>
        ) : data && !data.total && !data.links.length && !isFetching ? (
          <div className="max-w-xl py-6" role="status">
            <p className="font-display text-[1.75rem]">{t('nothing', { q: query })}</p>
            <p className="mt-2 text-muted">{t('nothingText')}</p>
          </div>
        ) : data ? (
          <div id="search-results" role="listbox" aria-label={t('results')} className={cn('grid gap-10 transition-opacity duration-200 lg:grid-cols-[220px_1fr]', isFetching && 'opacity-60')}>
            <div>
              {data.links.length > 0 && (
                <Group title={t('sections')}>
                  <ul>{data.links.map((link, i) => <li key={link.href}><Link id={`search-${i}`} role="option" aria-selected={cursor === i} href={link.href} onClick={leave} className={cn('block py-1.5 hover:text-gold-dark', cursor === i && 'text-gold-dark underline underline-offset-4')}>{link.label}</Link></li>)}</ul>
                </Group>
              )}
            </div>
            <div>
              {data.products.length > 0 && (
                <Group title={t('results')} action={<Link href={catalog} onClick={leave} className="link-line text-xs font-semibold">{t('all', { count: data.total })}</Link>}>
                  <ul className="grid gap-x-8 sm:grid-cols-2">
                    {data.products.map((product, i) => {
                      const index = data.links.length + i;
                      return (
                        <li key={product.id}>
                          <Link id={`search-${index}`} role="option" aria-selected={cursor === index} href={`/product/${product.slug}`} onClick={leave} className={cn('flex items-center gap-4 border-b border-line py-3 transition-colors hover:bg-cream', cursor === index && 'bg-cream')}>
                            <span className="relative h-20 w-20 shrink-0 overflow-hidden bg-cream">{product.image && <Image src={product.image} alt="" fill sizes="96px" className="object-cover" />}</span>
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium">{product.name}</span>
                              <span className="mt-0.5 block text-xs text-muted">{product.sku}</span>
                              <Price value={product.price} old={product.oldPrice} className="mt-1" />
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </Group>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-20" />)}</div>
        )}
      </div>
    </div>
  );
}

function Group({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between gap-4"><h2 className="text-2xl">{title}</h2>{action}</div>
      {children}
    </div>
  );
}
