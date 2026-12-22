'use client';
import {
  Award, Bell, BookOpen, ChartNoAxesCombined, Coins, ExternalLink, Gem, History, Image as ImageIcon, LayoutDashboard, Layers, LogOut, Megaphone, Menu, MessageSquareText, PackageOpen, PencilRuler, Ruler,
  Search, Settings, ShoppingBag, Sparkles, Store, Tag, TicketPercent, UserCog, Users, X, type LucideIcon,
} from 'lucide-react';
import { signOut } from 'next-auth/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { ROLE } from '@/lib/admin-labels';
import { cn } from '@/lib/cn';

type Role = 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER';
const LEVEL: Record<Role, number> = { MANAGER: 1, ADMIN: 2, SUPER_ADMIN: 3 };
type Item = [href: string, label: string, icon: LucideIcon, count?: 'orders' | 'reviews'];
const GROUPS: { title?: string; level: number; items: Item[] }[] = [
  { level: 1, items: [['/admin', 'Umumiy ko‘rinish', LayoutDashboard], ['/admin/reports', 'Statistika', ChartNoAxesCombined], ['/admin/ai', 'AI yordamchi', Sparkles], ['/admin/orders', 'Buyurtmalar', ShoppingBag, 'orders'], ['/admin/custom-rings', 'Maxsus uzuklar', PencilRuler], ['/admin/customers', 'Mijozlar', Users]] },
  { title: 'Katalog', level: 2, items: [['/admin/products', 'Mahsulotlar', Gem], ['/admin/stock', 'Ombor', PackageOpen], ['/admin/categories', 'Kategoriyalar', Tag], ['/admin/collections', 'Kolleksiyalar', BookOpen], ['/admin/reviews', 'Sharhlar', MessageSquareText, 'reviews']] },
  { title: 'Sayt', level: 2, items: [['/admin/banners', 'Bannerlar', ImageIcon], ['/admin/promotions', 'E’lonlar', Megaphone], ['/admin/coupons', 'Promokodlar', TicketPercent], ['/admin/stores', 'Do‘konlar', Store], ['/admin/settings', 'Matn va sozlamalar', Settings]] },
  { title: 'Konstruktor', level: 2, items: [['/admin/ring-models', 'Uzuk modellari', Layers], ['/admin/purities', 'Oltin narxi', Coins], ['/admin/gemstones', 'Toshlar', Gem], ['/admin/metals', 'Metallar', Award], ['/admin/sizes', 'O‘lchamlar', Ruler]] },
  { title: 'Tizim', level: 3, items: [['/admin/staff', 'Xodimlar', UserCog], ['/admin/audit', 'Amallar tarixi', History]] },
];

interface Props {
  role: Role;
  name: string;
  date: string;
  counts: { orders: number; reviews: number };
}
const Brand = ({ className }: { className?: string }) => (
  <span className={cn('inline-flex items-baseline gap-[0.34em] font-display leading-none font-medium tracking-[0.16em] whitespace-nowrap text-umber uppercase', className)}>Royal<span className="-mr-[0.16em] text-coal">Luxury</span></span>
);
const round = 'grid h-11 w-11 place-items-center text-sand transition-colors duration-200 hover:text-umber';

/** "Qum" ramka: yon ro'yxat iliq bej, yuqori qator och zig'ir, ish maydoni suli rangida; urg'u bronza-oltin. */
export function AdminNav(props: Props) {
  const [open, setOpen] = useState(false);
  const { counts, date } = props;
  return (
    <>
      <aside className="hidden border-r border-coal-line bg-parchment text-umber lg:row-span-2 lg:block">
        <div className="sticky top-0 flex h-dvh flex-col">
          <Link href="/admin" className="flex h-16 shrink-0 items-center border-b border-coal-line px-6"><Brand className="text-[1.375rem]" /></Link>
          <Links {...props} />
        </div>
      </aside>
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-coal-line bg-linen/90 px-4 text-umber backdrop-blur-md md:px-8 lg:h-16 lg:px-10">
        <button type="button" className={cn(round, '-ml-3 lg:hidden')} aria-label="Bo‘limlar" onClick={() => setOpen(true)}><Menu size={22} strokeWidth={1.4} /></button>
        <Link href="/admin" className="lg:hidden"><Brand className="text-[1.0625rem]" /></Link>
        <form action="/admin/orders" className="relative hidden w-full max-w-md lg:block">
          <Search size={16} strokeWidth={1.5} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sand" />
          <input name="q" type="search" placeholder="Buyurtma raqami, ism yoki telefon" aria-label="Buyurtma qidirish" className="h-10 w-full rounded-[2px] border border-coal-line bg-shell pr-3 pl-10 text-sm text-umber transition-colors duration-200 outline-none placeholder:text-sand hover:border-line-strong focus:border-champagne" />
        </form>
        <div className="ml-auto flex items-center gap-1">
          <span className="mr-4 hidden text-sm text-sand xl:block">{date}</span>
          <a href="/" target="_blank" className="hidden min-h-11 items-center gap-2 px-3 text-sm text-sand transition-colors duration-200 hover:text-coal sm:flex">Saytni ochish <ExternalLink size={14} strokeWidth={1.5} /></a>
          <Link href="/admin/orders?status=NEW" aria-label={counts.orders ? `Yangi buyurtmalar: ${counts.orders}` : 'Yangi buyurtma yo‘q'} className={cn(round, 'relative -mr-2')}>
            <Bell size={20} strokeWidth={1.4} />
            {counts.orders > 0 && <span aria-hidden className="absolute top-1 right-0.5 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-coal px-1 text-[0.6875rem] font-bold text-white tabular-nums">{counts.orders}</span>}
          </Link>
        </div>
      </header>
      <Dialog open={open} onClose={() => setOpen(false)} side="left" title="Boshqaruv" bare className="max-w-[320px]! bg-parchment! text-umber">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-coal-line pr-1 pl-6"><Brand className="text-[1.0625rem]" /><button type="button" className={round} aria-label="Yopish" onClick={() => setOpen(false)}><X size={20} strokeWidth={1.4} /></button></div>
        <div className="flex min-h-0 flex-1 flex-col" onClick={(event) => (event.target as HTMLElement).closest('a') && setOpen(false)}><Links {...props} /></div>
      </Dialog>
    </>
  );
}

function Links({ role, name, counts }: Props) {
  const path = usePathname();
  const current = (href: string) => (href === '/admin' ? path === href : path === href || path.startsWith(`${href}/`));
  return (
    <>
      <nav aria-label="Boshqaruv" className="min-h-0 flex-1 overflow-y-auto px-3 pt-3 pb-6 text-sm [scrollbar-color:var(--color-line-strong)_transparent] [scrollbar-width:thin]">
        {GROUPS.filter((group) => LEVEL[role] >= group.level).map((group) => (
          <div key={group.title ?? 'main'} className="mb-5">
            {group.title && <p className="px-3 pb-1.5 text-[0.6875rem] font-semibold tracking-[0.14em] text-sand uppercase">{group.title}</p>}
            <ul>
              {group.items.map(([href, label, Icon, count]) => {
                const on = current(href);
                return (
                  <li key={href}>
                    <Link href={href} aria-current={on ? 'page' : undefined} className={cn('flex min-h-11 items-center gap-3 rounded-[2px] px-3 transition-colors duration-200 lg:min-h-9', on ? 'bg-sesame font-semibold text-umber shadow-[inset_2px_0_0_var(--color-coal)]' : 'text-umber/85 hover:bg-sesame/50 hover:text-umber')}>
                      <Icon size={17} strokeWidth={1.4} aria-hidden className={on ? 'text-coal' : 'text-sand'} />
                      <span className="flex-1">{label}</span>
                      {count && counts[count] > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-coal px-1.5 text-[0.6875rem] font-bold text-white tabular-nums">{counts[count]}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex shrink-0 items-center gap-3 border-t border-coal-line px-6 py-4 text-sm">
        <Link href="/admin/settings?tab=login" title="Login va parolni almashtirish" className="min-w-0 flex-1 transition-colors duration-200 hover:text-coal"><span className="block truncate font-medium">{name}</span><span className="block text-xs text-sand">{ROLE[role]}</span></Link>
        <button type="button" aria-label="Chiqish" title="Chiqish" className={cn(round, '-mr-3')} onClick={() => void signOut({ redirect: false }).then(() => location.assign('/login'))}><LogOut size={18} strokeWidth={1.4} /></button>
      </div>
    </>
  );
}
