import type { Metadata } from 'next';
import { Head, Panel, query } from '@/components/admin/bits';
import { HoursMap } from '@/components/admin/hours-map';
import { Bars, Delta, Facts, KpiRow, kpis, PERIODS, PeriodTabs } from '@/components/admin/stats';
import { TopList } from '@/components/admin/top-list';
import { TrendChart } from '@/components/admin/trend-chart';
import { DELIVERY, PAYMENT, STATUS } from '@/lib/admin-labels';
import { formatDate } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import type { DeliveryMethodId, PaymentMethodId } from '@/lib/order';
import { staffPage } from '@/server/admin';
import { parsePeriod, today } from '@/server/reports';
import { periodDays, previousPeriod, shopState, statistics } from '@/server/statistics';

export const metadata: Metadata = { title: 'Statistika' };
const date = (key: string) => formatDate(`${key}T00:00:00+05:00`);
const part = (value: number, all: number) => (all ? `${Math.round((value / all) * 100)}%` : '0%');

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; days?: string }> }) {
  const user = await staffPage('MANAGER');
  const admin = user.role !== 'MANAGER';
  const params = await searchParams;
  const chosen = PERIODS.find(([value]) => String(value) === params.days)?.[0];
  const period = chosen ? parsePeriod(undefined, undefined, chosen) : parsePeriod(params.from, params.to);
  const [stats, shop] = await Promise.all([statistics(period), shopState()]);
  const { now, before } = stats;
  const length = periodDays(period);
  const active = period.to === today() ? (PERIODS.find(([value]) => value === length)?.[0] ?? null) : null;
  const past = previousPeriod(period);
  const { customers, stock } = shop;
  return (
    <>
      <Head title="Statistika" lead={`${date(period.from)} – ${date(period.to)}. Oldingi davr: ${date(past.from)} – ${date(past.to)}. Sotuvga to‘langan yoki topshirilgan buyurtmalar kiradi.`}>
        <a href={`/api/admin/orders/export${query({}, { ...period })}`} className="btn btn-line btn-sm">Excel yuklab olish</a>
      </Head>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <PeriodTabs href="/admin/reports" active={active} />
        <form className="flex flex-wrap items-end gap-2 text-sm">
          <label className="grid gap-1 text-xs text-muted">Dan<input type="date" name="from" defaultValue={period.from} max={today()} className="field text-ink" /></label>
          <label className="grid gap-1 text-xs text-muted">Gacha<input type="date" name="to" defaultValue={period.to} max={today()} className="field text-ink" /></label>
          <button type="submit" className="btn btn-solid btn-sm">Ko‘rsatish</button>
        </form>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-6">
        <section className="min-w-0 border border-line bg-white xl:col-span-6">
          <div className="grid gap-x-12 gap-y-6 p-5 md:p-6 xl:grid-cols-[minmax(250px,1fr)_minmax(0,3fr)]">
            <div>
              <h2 className="text-[1.625rem]">Sotuv summasi</h2>
              <p className="mt-4 text-[1.75rem] leading-tight font-semibold tabular-nums">{formatPrice(now.total)}</p>
              <p className="mt-2"><Delta now={now.total} before={before.total} /></p>
            </div>
            <TrendChart days={now.days} before={before.days} unit="price" label="Kunlik sotuv summasi" empty="Bu davrda sotuv yo‘q" />
          </div>
          <div className="[&>dl]:border-b-0"><KpiRow items={kpis(stats)} /></div>
        </section>

        <Panel title="Ko‘p sotilganlar" className="xl:col-span-3" note="Uzuk narxi bo‘yicha, chegirma va yetkazishsiz"><TopList rows={stats.top} linked={admin} /></Panel>
        <div className="grid gap-6 xl:col-span-3">
          <Panel title="Kategoriyalar" note="Uzuk bir necha bo‘limda tursa, birinchi bo‘limida sanaladi"><Bars rows={stats.categories} /></Panel>
          <Panel title="Metall rangi"><Bars rows={stats.metals} /></Panel>
          <Panel title="To‘lov usullari"><Bars rows={stats.methods.map((row) => ({ ...row, label: PAYMENT[row.id as PaymentMethodId] }))} /></Panel>
        </div>

        <Panel title="Buyurtma qachon tushadi" className="xl:col-span-4" note="Berilgan barcha buyurtmalar, Toshkent vaqti bilan"><HoursMap hours={stats.hours} /></Panel>
        <Panel title="Holatlar" className="xl:col-span-2"><Bars unit="count" empty="Bu davrda buyurtma yo‘q" rows={stats.statuses.filter((row) => row.count).map(({ status, count }) => ({ label: STATUS[status], count, total: 0, href: `/admin/orders${query({ from: period.from, to: period.to }, { status })}` }))} /></Panel>

        <Panel title="Yetkazish" className="xl:col-span-3"><Bars rows={stats.delivery.map((row) => ({ ...row, label: DELIVERY[row.id as DeliveryMethodId] }))} /></Panel>
        <Panel title="Hududlar" className="xl:col-span-3"><Bars rows={stats.regions} empty="Yetkazib berilgan buyurtma yo‘q" /></Panel>

        <Panel title="Yangi mijozlar" className={admin ? 'xl:col-span-3' : 'xl:col-span-4'}><TrendChart days={now.joined} unit="people" label="Kunlik yangi mijozlar" empty="Bu davrda hech kim ro‘yxatdan o‘tmagan" /></Panel>
        <div className={admin ? 'grid gap-6 xl:col-span-3' : 'xl:col-span-2'}>
          <Panel title="Mijozlar bazasi" note="Hozirgi holat, davrga bog‘liq emas">
            <Facts rows={[['Ro‘yxatdan o‘tgan', `${customers.total} kishi`], ['Telegram ulangan', `${customers.telegram} kishi`, part(customers.telegram, customers.total)], ['Pasporti kiritilgan', `${customers.identity} kishi`, part(customers.identity, customers.total)], ['Xarid qilgan, mehmonlar bilan', `${customers.buyers} kishi`], ['Qayta xarid qilgan', `${customers.repeat} kishi`, part(customers.repeat, customers.buyers)]]} />
          </Panel>
          {admin && (
            <Panel title="Ombor" note="Sotuvdagi uzuklar, hozirgi holat">
              <Facts rows={[['Uzuklar soni', `${stock.units} dona`], ['Sotuv narxidagi qiymati', formatPrice(stock.value)], ['Tugagan variantlar', `${stock.empty} ta`, `${stock.variants} tadan`]]} />
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
