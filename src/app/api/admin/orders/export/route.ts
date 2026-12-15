import ExcelJS from 'exceljs';
import { DELIVERY, PAY_STATUS, PAYMENT, STATUS } from '@/lib/admin-labels';
import { pick } from '@/lib/locale';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { route } from '@/server/http';
import { regionName } from '@/server/order-view';
import { orderWhere } from '@/server/reports';
import { requireStaff } from '@/server/session';

export const GET = route(async (request) => {
  const user = await requireStaff('MANAGER');
  const filter = Object.fromEntries(request.nextUrl.searchParams);
  const orders = await db.order.findMany({
    where: orderWhere(filter), orderBy: { createdAt: 'desc' }, take: 10_000,
    include: { items: true, store: true, customRings: { include: { configuration: { include: { ringModel: true } } } } },
  });
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Buyurtmalar', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = [
    { header: 'Raqam', key: 'number', width: 18 }, { header: 'Sana', key: 'date', width: 17, style: { numFmt: 'dd.mm.yyyy hh:mm' } }, { header: 'Holat', key: 'status', width: 16 },
    { header: 'Mijoz', key: 'name', width: 24 }, { header: 'Telefon', key: 'phone', width: 16 }, { header: 'Mahsulotlar', key: 'items', width: 60, style: { alignment: { wrapText: true, vertical: 'top' } } },
    { header: 'Yetkazish', key: 'delivery', width: 20 }, { header: 'Manzil', key: 'address', width: 40 }, { header: 'To‘lov', key: 'payment', width: 14 }, { header: 'To‘lov holati', key: 'paid', width: 14 },
    ...(['subtotal', 'discount', 'deliveryPrice', 'total'] as const).map((key, i) => ({ header: ['Mahsulotlar summasi', 'Chegirma', 'Yetkazish narxi', 'Jami'][i]!, key, width: 18, style: { numFmt: '#,##0' } })),
  ];
  sheet.getRow(1).font = { bold: true };
  for (const order of orders)
    sheet.addRow({
      number: order.number, date: new Date(order.createdAt.getTime() + 5 * 3600_000), status: STATUS[order.status], name: order.customerName, phone: order.phone,
      items: [...order.items.map((i) => `${pick(i.name, 'uz')} (${pick(i.details, 'uz')}) × ${i.quantity}`), ...order.customRings.map((r) => `Maxsus uzuk: ${pick(r.configuration.ringModel.name, 'uz')}`)].join('\n'),
      delivery: DELIVERY[order.deliveryMethod], address: order.store ? pick(order.store.name, 'uz') : [regionName(order.region, 'uz'), order.district, order.street].filter(Boolean).join(', '),
      payment: PAYMENT[order.paymentMethod], paid: PAY_STATUS[order.paymentStatus],
      subtotal: Number(order.subtotal), discount: Number(order.discount), deliveryPrice: Number(order.deliveryPrice), total: Number(order.total),
    });
  // Mijoz yozgan matn Excel'da formula bo'lib ishlamaydi: ExcelJS satrlarni matn turi bilan yozadi
  await audit(user.id, 'export', 'orders', null, { count: orders.length, filter });
  return new Response(await book.xlsx.writeBuffer(), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="buyurtmalar-${new Date().toISOString().slice(0, 10)}.xlsx"`, 'Cache-Control': 'no-store',
    },
  });
});
