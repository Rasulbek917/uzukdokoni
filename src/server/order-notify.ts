import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { DELIVERY, PAYMENT } from '@/lib/admin-labels';
import { pick } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { formatPhone } from '@/lib/phone';
import { db } from './db';
import { env } from './env';
import { regionName } from './order-view';
import { adminChatIds, telegramCall } from './telegram';

/*
 * Yangi buyurtma tushganda admin chatlariga Telegram xabar ketadi:
 * avval mahsulot rasmlari (har birining nomi va narxi bilan), keyin to'liq buyurtma ma'lumoti.
 * Xato bo'lsa buyurtma buzilmaydi: faqat jurnalga yoziladi.
 */
export const esc = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const sum = (value: number | bigint | { toString(): string }) => formatPrice(typeof value === 'object' ? Number(value.toString()) : value, 'uz');

const PUBLIC = path.join(process.cwd(), 'public');

/** Rasmni topadi (S3, yuklangan fayl yoki public/) va Telegram qabul qiladigan JPEG ga aylantiradi. */
export async function loadImage(src: string | null | undefined): Promise<Buffer | null> {
  if (!src) return null;
  try {
    let data: Buffer | null = null;
    if (src.startsWith('data:')) data = Buffer.from(src.slice(src.indexOf(',') + 1), 'base64');
    else if (/^https?:\/\//.test(src)) data = await download(src);
    else {
      const clean = src.split('?')[0]!;
      const relative = clean.startsWith('/api/uploads/') ? path.join('uploads', clean.slice('/api/uploads/'.length)) : clean.replace(/^\/+/, '');
      const file = path.resolve(PUBLIC, relative);
      if (file.startsWith(PUBLIC + path.sep)) data = await readFile(file).catch(() => null);
      data ??= await download(`${env.siteUrl}${clean.startsWith('/') ? '' : '/'}${clean}`);
    }
    if (!data) return null;
    return await sharp(data).rotate().flatten({ background: '#ffffff' }).resize(1280, 1280, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  } catch {
    return null;
  }
}

async function download(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  return response?.ok ? Buffer.from(await response.arrayBuffer()) : null;
}

export async function upload(method: string, form: FormData) {
  const response = await fetch(`https://api.telegram.org/bot${env.telegram}/${method}`, { method: 'POST', body: form, signal: AbortSignal.timeout(30_000) });
  const json = (await response.json().catch(() => null)) as { ok?: boolean; description?: string } | null;
  if (!json?.ok) throw new Error(`telegram ${method}: ${json?.description ?? response.status}`);
}

export type Photo = { data: Buffer; caption: string };

export async function sendPhotos(chatId: string, photos: Photo[]) {
  for (let i = 0; i < photos.length; i += 10) {
    const chunk = photos.slice(i, i + 10);
    const form = new FormData();
    form.append('chat_id', chatId);
    if (chunk.length === 1) {
      form.append('photo', new Blob([new Uint8Array(chunk[0]!.data)], { type: 'image/jpeg' }), 'photo.jpg');
      form.append('caption', chunk[0]!.caption);
      form.append('parse_mode', 'HTML');
      await upload('sendPhoto', form);
      continue;
    }
    form.append('media', JSON.stringify(chunk.map((photo, n) => ({ type: 'photo', media: `attach://p${n}`, caption: photo.caption, parse_mode: 'HTML' }))));
    chunk.forEach((photo, n) => form.append(`p${n}`, new Blob([new Uint8Array(photo.data)], { type: 'image/jpeg' }), `p${n}.jpg`));
    await upload('sendMediaGroup', form);
  }
}

export async function notifyNewOrder(orderId: string) {
  if (!env.telegram) return;
  const chats = await adminChatIds();
  if (!chats.length) return;
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { store: true, items: true, customRings: { include: { configuration: { include: { ringModel: true } } } } },
  });
  if (!order) return;

  const items = [
    ...order.items.map((item) => ({ name: pick(item.name, 'uz'), details: pick(item.details, 'uz'), sku: item.sku, image: item.image, price: Number(item.price), quantity: item.quantity })),
    ...order.customRings.map(({ configuration, price }) => ({
      name: `Maxsus uzuk: ${pick(configuration.ringModel.name, 'uz')}`, details: '', sku: '', image: configuration.previewUrl ?? configuration.ringModel.image, price: Number(price), quantity: 1,
    })),
  ];

  const address = order.store
    ? `${pick(order.store.name, 'uz')}, ${pick(order.store.address, 'uz')}`
    : [regionName(order.region, 'uz'), order.district, order.street, order.landmark && `mo‘ljal: ${order.landmark}`].filter(Boolean).join(', ');

  const lines = [
    `🛍 <b>Yangi buyurtma ${esc(order.number)}</b>${order.oneClick ? ' (bir bosishda)' : ''}`,
    '',
    `👤 ${esc(order.customerName)}`,
    `📞 ${esc(formatPhone(order.phone))}`,
    `🚚 ${esc(DELIVERY[order.deliveryMethod])}${address ? `: ${esc(address)}` : ''}`,
    `💳 ${esc(PAYMENT[order.paymentMethod])}`,
    order.comment && `💬 ${esc(order.comment)}`,
    '',
    '<b>Mahsulotlar:</b>',
    ...items.map((item, n) => `${n + 1}. ${esc(item.name)}${item.details ? ` (${esc(item.details)})` : ''}\n    ${item.quantity} × ${sum(item.price)} = <b>${sum(item.price * item.quantity)}</b>`),
    '',
    `Mahsulotlar: ${sum(order.subtotal)}`,
    Number(order.discount) > 0 && `Chegirma${order.couponCode ? ` (${esc(order.couponCode)})` : ''}: −${sum(order.discount)}`,
    `Yetkazish: ${Number(order.deliveryPrice) ? sum(order.deliveryPrice) : 'bepul'}`,
    `💰 <b>Jami: ${sum(order.total)}</b>`,
  ].filter((line) => line !== false && line !== null && line !== undefined);
  const summary = lines.join('\n').slice(0, 4000);
  const markup = env.siteUrl.startsWith('https://') ? { inline_keyboard: [[{ text: 'Admin panelda ochish', url: `${env.siteUrl}/admin/orders/${order.id}` }]] } : undefined;

  const photos = (
    await Promise.all(
      items.map(async (item) => {
        const data = await loadImage(item.image);
        const caption = `<b>${esc(item.name)}</b>${item.details ? `\n${esc(item.details)}` : ''}${item.sku ? `\nArtikul: ${esc(item.sku)}` : ''}\n${item.quantity} × ${sum(item.price)}`;
        return data && { data, caption: caption.slice(0, 1000) };
      }),
    )
  ).filter((photo): photo is Photo => Boolean(photo));

  for (const chatId of chats) {
    try {
      if (photos.length) await sendPhotos(chatId, photos).catch((error: unknown) => console.error('[telegram] rasm yuborilmadi:', (error as Error).message));
      await telegramCall('sendMessage', { chat_id: chatId, text: summary, parse_mode: 'HTML', reply_markup: markup, link_preview_options: { is_disabled: true } });
    } catch (error) {
      console.error(`[telegram] ${chatId} ga buyurtma xabari ketmadi:`, (error as { details?: unknown }).details ?? (error as Error).message);
    }
  }
}
