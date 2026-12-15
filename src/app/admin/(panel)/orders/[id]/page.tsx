import { Phone, Send } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, Head, Panel } from '@/components/admin/bits';
import { OrderActions, OrderNote, ProductionForm } from '@/components/admin/order-actions';
import { DELIVERY, PAY_STATUS, PAYMENT, STATUS } from '@/lib/admin-labels';
import { formatDate, pick } from '@/lib/locale';
import { formatDecimal, formatPrice } from '@/lib/money';
import { formatPhone } from '@/lib/phone';
import { ringConfigSchema } from '@/lib/ring-config';
import { SHAPE_OPTIONS } from '@/lib/admin-resources';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';
import { regionName } from '@/server/order-view';

export const metadata: Metadata = { title: 'Buyurtma' };
const KIND = { NAME: 'ism', DATE: 'sana', TEXT: 'matn' } as const;
const FONT = { SERIF: 'Klassik', SANS: 'Zamonaviy', SCRIPT: 'Qo‘lyozma' } as const;

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await staffPage('MANAGER');
  const { id } = await params;
  const order = await db.order.findUnique({
    where: { id },
    include: {
      store: true, items: { include: { variant: { select: { productId: true } } } }, history: { orderBy: { createdAt: 'desc' } }, payments: { orderBy: { createdAt: 'desc' } },
      customRings: { include: { configuration: { include: { ringModel: true } } } },
    },
  });
  if (!order) notFound();
  const [metals, gems, earlier] = await Promise.all([
    order.customRings.length ? db.metal.findMany() : [], order.customRings.length ? db.gemstone.findMany() : [], db.order.count({ where: { phone: order.phone, id: { not: id } } }),
  ]);
  const name = (list: { code: string; name: unknown }[], code: string) => pick(list.find((x) => x.code === code)?.name, 'uz') || code;
  const address = order.store ? `${pick(order.store.name, 'uz')}, ${pick(order.store.address, 'uz')}` : [regionName(order.region, 'uz'), order.district, order.street, order.landmark && `mo‘ljal: ${order.landmark}`].filter(Boolean).join(', ');
  return (
    <>
      <Head title={order.number} lead={`${formatDate(order.createdAt, 'uz', true)}${order.oneClick ? ' · bir bosishda buyurtma' : ''}`} back={['/admin/orders', 'Buyurtmalar']}><Badge tone={order.status}>{STATUS[order.status]}</Badge></Head>
      <div className="grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <div className="grid content-start gap-10">
          <Panel title="Holatni o‘zgartirish"><OrderActions id={id} status={order.status} payment={order.paymentMethod} paymentStatus={order.paymentStatus} /></Panel>
          {order.items.length > 0 && (
            <Panel title="Mahsulotlar">
              <ul>
                {order.items.map((item) => (
                  <li key={item.id} className="flex gap-4 border-b border-line py-3 text-sm">
                    <span className="relative h-16 w-16 shrink-0 overflow-hidden bg-cream">{item.image && <Image src={item.image} alt="" fill sizes="64px" className="object-cover" />}</span>
                    <div className="min-w-0 flex-1">{item.variant && user.role !== 'MANAGER' ? <Link href={`/admin/products/${item.variant.productId}`} className="link-line font-medium">{pick(item.name, 'uz')}</Link> : <span className="font-medium">{pick(item.name, 'uz')}</span>}<p className="text-muted">{pick(item.details, 'uz')}</p><p className="text-xs text-muted">{item.sku}</p></div>
                    <p className="text-right whitespace-nowrap tabular-nums">{item.quantity} × {formatPrice(item.price)}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {order.customRings.map(({ id: customId, configuration, price, production, managerNote }) => {
            const parsed = ringConfigSchema.safeParse(configuration.config);
            const c = parsed.success ? parsed.data : null;
            const rows: [string, string][] = c
              ? [
                  ['Model', pick(configuration.ringModel.name, 'uz')], ['Metall', name(metals, c.metal)], ['Proba', String(c.purity)], ['O‘lcham', formatDecimal(c.size / 10, 'uz')], ['Eni', `${formatDecimal(c.width / 1000, 'uz')} mm`], ['Taxminiy vazn', `${formatDecimal(configuration.weightMg / 1000, 'uz')} g`],
                  ['Tosh', c.stone ? `${name(gems, c.stone.code)}, ${SHAPE_OPTIONS.find((s) => s.value === c.stone!.shape)?.label}, ${formatDecimal(c.stone.milliCt / 1000, 'uz')} ct` : 'Toshsiz'],
                  ['Gravyura', c.engraving ? `«${c.engraving.text}» (${KIND[c.engraving.kind]}, shrift: ${FONT[c.engraving.font]})` : 'Yo‘q'], ['Narxi', formatPrice(price)],
                ]
              : [];
            return (
              <Panel key={customId} title="Maxsus uzuk">
                <div className="grid gap-6 md:grid-cols-[220px_1fr]">
                  <span className="relative block aspect-square max-w-[220px] overflow-hidden bg-cream"><Image src={configuration.previewUrl ?? configuration.ringModel.image ?? '/media/editorial/maxsus.webp'} alt="" fill sizes="220px" className="object-cover" /></span>
                  <div>
                    <dl className="text-sm">{rows.map(([label, value]) => <div key={label} className="grid grid-cols-[8rem_1fr] gap-3 border-b border-line py-1.5"><dt className="text-muted">{label}</dt><dd>{value}</dd></div>)}</dl>
                    <ProductionForm orderId={id} customId={customId} production={production} note={managerNote ?? ''} />
                  </div>
                </div>
              </Panel>
            );
          })}
          <Panel title="Menejer izohi"><OrderNote id={id} note={order.managerNote ?? ''} /></Panel>
          <Panel title="Tarix">
            <ol className="text-sm">{order.history.map((h) => <li key={h.id} className="grid grid-cols-[10rem_1fr] gap-4 border-b border-line py-2 max-md:grid-cols-1 max-md:gap-0"><span className="text-muted">{formatDate(h.createdAt, 'uz', true)}</span><span>{STATUS[h.status]}{h.actorName && <span className="text-muted"> · {h.actorName}</span>}{h.note && <span className="block text-muted">{h.note}</span>}</span></li>)}</ol>
          </Panel>
        </div>
        <aside className="grid content-start gap-10">
          <Panel title="Mijoz">
            <p className="font-medium">{order.userId ? <Link href={`/admin/customers/${order.userId}`} className="link-line">{order.customerName}</Link> : order.customerName}</p>
            <p className="tabular-nums">{formatPhone(order.phone)}</p>
            {earlier > 0 && <Link href={`/admin/orders?q=${encodeURIComponent(order.phone)}`} className="link-line text-sm text-muted">Yana {earlier} ta buyurtmasi bor</Link>}
            <div className="mt-4 flex gap-2"><a href={`tel:${order.phone}`} className="btn btn-line btn-sm"><Phone size={15} />Qo‘ng‘iroq</a><a href={`https://t.me/${order.phone}`} target="_blank" rel="noopener noreferrer" className="btn btn-line btn-sm"><Send size={15} />Telegram</a></div>
          </Panel>
          <Panel title="Yetkazish"><p className="text-sm">{DELIVERY[order.deliveryMethod]}</p><p className="text-sm text-muted">{address || 'Manzil menejer bilan kelishiladi'}</p>{order.comment && <p className="mt-3 bg-ivory p-3 text-sm">{order.comment}</p>}</Panel>
          <Panel title="To‘lov">
            <p className="flex justify-between text-sm"><span>{PAYMENT[order.paymentMethod]}</span><Badge tone={order.paymentStatus}>{PAY_STATUS[order.paymentStatus]}</Badge></p>
            <dl className="mt-3 text-sm tabular-nums">
              {([['Mahsulotlar', order.subtotal], ...(order.discount ? [[`Chegirma ${order.couponCode ?? ''}`, -order.discount]] : []), ['Yetkazish', order.deliveryPrice]] as [string, bigint][]).map(([label, value]) => <div key={label} className="flex justify-between py-1"><dt className="text-muted">{label}</dt><dd>{value < 0n ? '−' : ''}{formatPrice(value < 0n ? -value : value)}</dd></div>)}
              <div className="mt-1 flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Jami</dt><dd>{formatPrice(order.total)}</dd></div>
            </dl>
            {order.payments.length > 0 && <ul className="mt-4 text-xs text-muted">{order.payments.map((p) => <li key={p.id} className="border-t border-line py-2">{PAYMENT[p.provider]}{p.sandbox && ' (sinov)'} · {{ CREATED: 'boshlangan', PERFORMED: 'o‘tkazilgan', CANCELLED: 'bekor', REFUNDED: 'qaytarilgan' }[p.status]} · {formatPrice(p.amount)}<span className="block">{formatDate(p.createdAt, 'uz', true)}</span></li>)}</ul>}
          </Panel>
        </aside>
      </div>
    </>
  );
}
