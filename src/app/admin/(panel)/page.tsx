import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Badge, Panel } from '@/components/admin/bits';
import { Bars, Delta, KpiRow, kpis, PERIODS, PeriodTabs } from '@/components/admin/stats';
import { TopList } from '@/components/admin/top-list';
import { TrendChart } from '@/components/admin/trend-chart';
import { PRODUCTION, STATUS } from '@/lib/admin-labels';
import { cn } from '@/lib/cn';
import { formatDate, pick } from '@/lib/locale';
import { formatNumber, formatPrice } from '@/lib/money';
import { formatSize } from '@/lib/product-kind';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';
import { parsePeriod, SOLD, today, within } from '@/server/reports';
import { statistics } from '@/server/statistics';

const STEPS = ['NEW', 'CONFIRMED', 'PREPARING', 'READY', 'SHIPPING'] as const;

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const user = await staffPage('MANAGER');
  const admin = user.role !== 'MANAGER';
  const { days: raw } = await searchParams;
  const days = PERIODS.find(([value]) => String(value) === raw)?.[0] ?? 30;
  const day = today();
  const [stats, sales, live, fresh, customs, low] = await Promise.all([
    statistics(parsePeriod(undefined, undefined, days)),
    db.order.aggregate({ where: { ...SOLD, createdAt: within({ from: day, to: day }) }, _sum: { total: true }, _count: true }),
    db.order.groupBy({ by: ['status'], where: { status: { in: [...STEPS] } }, _count: true }),
    db.order.findMany({ where: { status: 'NEW' }, orderBy: { createdAt: 'desc' }, take: 6, select: { id: true, number: true, customerName: true, total: true, createdAt: true, oneClick: true } }),
    db.customRingOrder.findMany({ where: { production: { not: 'DONE' }, order: { status: { notIn: ['CANCELLED', 'DELIVERED'] } } }, orderBy: { createdAt: 'desc' }, take: 5, include: { order: { select: { id: true, number: true } }, configuration: { select: { ringModel: { select: { name: true } } } } } }),
    db.$queryRaw<{ id: string; productId: string; quantity: number; name: unknown; metal: unknown; purity: number; size: number | null }[]>`
      SELECT v."id", v."productId", i."quantity", p."name", m."name" AS metal, g."value" AS purity, s."value" AS size
      FROM "Inventory" i JOIN "ProductVariant" v ON v."id" = i."variantId" JOIN "Product" p ON p."id" = v."productId" JOIN "Metal" m ON m."id" = v."metalId" JOIN "GoldPurity" g ON g."id" = v."purityId" LEFT JOIN "RingSize" s ON s."id" = v."sizeId"
      WHERE i."quantity" <= i."lowStock" AND v."active" AND p."status" = 'ACTIVE' ORDER BY i."quantity", p."sku" LIMIT 6`,
  ]);
  const { now, before } = stats;
  const waiting = (status: string) => live.find((row) => row.status === status)?._count ?? 0;
  return (
    <>
      <section className="-mx-4 -mt-7 mb-6 border-b border-coal-line bg-white px-4 pt-7 text-ink md:-mx-8 md:px-8 lg:-mx-10 lg:-mt-9 lg:px-10 lg:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[2.25rem] md:text-[2.75rem]">Umumiy ko‘rinish</h1>
          <PeriodTabs href="/admin" active={days} />
        </div>
        <div className="grid gap-x-12 gap-y-8 pt-8 pb-8 xl:grid-cols-[minmax(320px,1fr)_minmax(0,2.2fr)]">
          <div className="flex min-w-0 flex-col [container-type:inline-size]">
            <h2 className="font-sans! text-sm font-normal tracking-normal text-muted">{days === 365 ? 'Bir yillik sotuv' : `${days} kunlik sotuv`}</h2>
            {/* Raqam uzunligiga qarab kichrayadi: milliardlar ham ustunidan chiqmaydi */}
            <p className="mt-2 font-display leading-none font-medium tracking-[-0.01em] whitespace-nowrap lining-nums" style={{ fontSize: `min(4.5rem, ${Math.floor(235 / formatNumber(now.total).length)}cqw)` }}>{formatNumber(now.total)}</p>
            <p className="mt-2 text-sm text-muted">so‘m</p>
            <p className="mt-4"><Delta now={now.total} before={before.total} /></p>
            <dl className="mt-7 border-t border-line pt-4 text-sm xl:mt-auto">
              <div className="flex items-baseline justify-between gap-4"><dt className="text-muted">Bugun</dt><dd className="font-semibold tabular-nums">{formatPrice(sales._sum.total ?? 0)}</dd></div>
              <div className="mt-1 flex items-baseline justify-between gap-4"><dt className="text-muted">Bugungi sotuvlar</dt><dd className="tabular-nums">{sales._count} ta</dd></div>
            </dl>
          </div>
          <TrendChart days={now.days} before={before.days} unit="price" label="Kunlik sotuv summasi" empty="Bu davrda hali sotuv yo‘q. To‘langan yoki topshirilgan buyurtma shu yerda chiqadi." />
        </div>
        <div className="-mx-4 md:-mx-8 lg:-mx-10"><KpiRow items={kpis(stats)} /></div>
      </section>

      <section aria-label="Ishdagi buyurtmalar" className="mb-6">
        <ol className="no-scrollbar -mx-4 flex overflow-x-auto border-y border-line bg-white md:mx-0 md:border-x">
          {STEPS.map((status, index) => {
            const count = waiting(status);
            return (
              <li key={status} className="relative min-w-40 flex-1 border-line not-first:border-l">
                <Link href={`/admin/orders?status=${status}`} className="group block px-5 py-4 transition-colors duration-200 hover:bg-cream">
                  <span className={cn('block font-display text-[2.25rem] leading-none lining-nums', count ? (status === 'NEW' ? 'text-gold-dark' : 'text-ink') : 'text-muted')}>{count}</span>
                  <span className="mt-1.5 block text-sm text-muted transition-colors group-hover:text-ink">{STATUS[status]}</span>
                </Link>
                {index < STEPS.length - 1 && <ChevronRight size={15} strokeWidth={1.4} aria-hidden className="absolute top-1/2 -right-2 z-[1] -translate-y-1/2 bg-white text-line-strong" />}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid gap-6">
          <Panel title="Javob kutayotgan buyurtmalar" action={<Link href="/admin/orders?status=NEW" className="link-line">Barchasi</Link>}>
            {!fresh.length && <p className="text-sm text-muted">Yangi buyurtma yo‘q. Hammasiga javob berilgan.</p>}
            <ul className="-my-1">
              {fresh.map((o) => (
                <li key={o.id} className="border-b border-line last:border-0">
                  <Link href={`/admin/orders/${o.id}`} className="grid grid-cols-[1fr_auto] gap-x-4 py-3 text-sm transition-colors duration-200 hover:text-gold-dark">
                    <span className="font-medium">{o.customerName}{o.oneClick && <span className="ml-2 font-normal text-muted">bir bosishda</span>}</span><span className="text-right font-medium tabular-nums">{formatPrice(o.total)}</span>
                    <span className="text-muted tabular-nums">{o.number}</span><span className="text-right text-muted">{formatDate(o.createdAt, 'uz', true)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Ko‘p sotilganlar" action={<Link href={`/admin/reports?days=${days}`} className="link-line">To‘liq statistika</Link>}><TopList rows={stats.top.slice(0, 5)} linked={admin} /></Panel>
        </div>
        <div className="grid gap-6">
          <Panel title="Kategoriyalar ulushi"><Bars rows={stats.categories.slice(0, 5)} /></Panel>
          <Panel title="Maxsus uzuklar" action={<Link href="/admin/custom-rings" className="link-line">Barchasi</Link>}>
            {!customs.length && <p className="text-sm text-muted">Ustaxonada maxsus uzuk yo‘q</p>}
            <ul className="-my-1">{customs.map((c) => <li key={c.id} className="border-b border-line last:border-0"><Link href={`/admin/orders/${c.order.id}`} className="flex items-center justify-between gap-4 py-2.5 text-sm transition-colors duration-200 hover:text-gold-dark"><span>{pick(c.configuration.ringModel.name, 'uz')} <span className="text-muted tabular-nums">{c.order.number}</span></span><Badge tone="">{PRODUCTION[c.production]}</Badge></Link></li>)}</ul>
          </Panel>
          <Panel title="Kam qolganlar" action={admin && <Link href="/admin/stock?low=1" className="link-line">Ombor</Link>}>
            {!low.length && <p className="text-sm text-muted">Hamma variant yetarli</p>}
            <ul className="-my-1">{low.map((v) => <li key={v.id} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 text-sm last:border-0"><span className="min-w-0"><span className="block truncate">{pick(v.name, 'uz')}</span><span className="text-xs text-muted">{pick(v.metal, 'uz')} · {v.purity}{v.size ? ` · ${formatSize(v.size, 'uz')}` : ''}</span></span><span className={cn('whitespace-nowrap', v.quantity ? 'tabular-nums' : 'text-danger')}>{v.quantity ? `${v.quantity} dona` : 'Tugagan'}</span></li>)}</ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
