import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Badge, Head, Pager, Table, Tabs } from '@/components/admin/bits';
import { PRODUCTION, STATUS } from '@/lib/admin-labels';
import { formatDate, pick } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { PRODUCTION_STATUSES } from '@/lib/order';
import { formatPhone } from '@/lib/phone';
import { ringConfigSchema } from '@/lib/ring-config';
import { staffPage } from '@/server/admin';
import { describeRing } from '@/server/cart';
import { db } from '@/server/db';
import { getRingOptions } from '@/server/ring-options';

export const metadata: Metadata = { title: 'Maxsus uzuklar' };
const SIZE = 25;

export default async function CustomRingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string }> }) {
  await staffPage('MANAGER');
  const { tab = '', page: raw } = await searchParams;
  const page = Math.max(1, Number(raw) || 1);
  const paging = { skip: (page - 1) * SIZE, take: SIZE, orderBy: { createdAt: 'desc' } } as const;
  const options = await getRingOptions();
  const describe = (config: unknown) => { const parsed = ringConfigSchema.safeParse(config); return parsed.success ? describeRing(options, parsed.data).uz : ''; };
  const stage = PRODUCTION_STATUSES.find((s) => s === tab);
  const where = stage ? { production: stage } : {};
  const preview = (url: string | null) => <span className="relative block h-14 w-14 overflow-hidden bg-cream">{url && <Image src={url} alt="" fill sizes="56px" className="object-cover" />}</span>;
  const [orders, designs, total] = tab === 'designs'
    ? await Promise.all([[], db.savedRingDesign.findMany({ ...paging, include: { user: { select: { name: true, phone: true } }, configuration: { include: { ringModel: true } } } }), db.savedRingDesign.count()])
    : await Promise.all([db.customRingOrder.findMany({ where, ...paging, include: { order: true, configuration: { include: { ringModel: true } } } }), [], db.customRingOrder.count({ where })]);
  return (
    <>
      <Head title="Maxsus uzuklar" lead="Konstruktorda yaratilgan uzuklar: buyurtmalar va mijozlar saqlagan dizaynlar." />
      <Tabs name="tab" value={tab} params={{ tab }} items={[['', 'Barcha buyurtmalar'], ...PRODUCTION_STATUSES.map((s) => [s, PRODUCTION[s]] as [string, string]), ['designs', 'Saqlangan dizaynlar']]} />
      {tab === 'designs' ? (
        <Table head={['', 'Uzuk', 'Mijoz', 'Sana', 'Narx']} empty={!designs.length && 'Hali dizayn saqlanmagan'}>
          {designs.map((d) => <tr key={d.id}><td>{preview(d.configuration.previewUrl ?? d.configuration.ringModel.image)}</td><td><a href={`/custom-ring?design=${d.shareCode}`} target="_blank" rel="noreferrer" className="link-line font-medium">{d.name || pick(d.configuration.ringModel.name, 'uz')}</a><span className="block text-xs text-muted">{describe(d.configuration.config)}</span></td><td>{d.user ? <>{d.user.name}<span className="block text-xs text-muted tabular-nums">{d.user.phone && formatPhone(d.user.phone)}</span></> : <span className="text-muted">Mehmon</span>}</td><td>{formatDate(d.createdAt)}</td><td className="whitespace-nowrap tabular-nums">{formatPrice(d.configuration.price)}</td></tr>)}
        </Table>
      ) : (
        <Table head={['', 'Uzuk', 'Buyurtma', 'Mijoz', 'Bosqich', 'Narx']} empty={!orders.length && 'Bu bosqichda uzuk yo‘q'}>
          {orders.map((r) => <tr key={r.id} className="relative hover:bg-cream"><td>{preview(r.configuration.previewUrl ?? r.configuration.ringModel.image)}</td><td><Link href={`/admin/orders/${r.orderId}`} className="font-medium after:absolute after:inset-0">{pick(r.configuration.ringModel.name, 'uz')}</Link><span className="block text-xs text-muted">{describe(r.configuration.config)}</span></td><td className="tabular-nums">{r.order.number}<span className="block"><Badge tone="">{STATUS[r.order.status]}</Badge></span></td><td>{r.order.customerName}<span className="block text-xs text-muted tabular-nums">{formatPhone(r.order.phone)}</span></td><td>{PRODUCTION[r.production]}</td><td className="whitespace-nowrap tabular-nums">{formatPrice(r.price)}</td></tr>)}
        </Table>
      )}
      <Pager page={page} pages={Math.ceil(total / SIZE)} params={{ tab }} />
    </>
  );
}
