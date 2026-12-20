import 'server-only';
import sharp from 'sharp';
import { z } from 'zod';
import { formatPrice } from '@/lib/money';
import { askAi, aiProviders, jsonSchemaOf, type AiTurn } from './ai';
import { db } from './db';
import { env } from './env';
import { esc, loadImage, sendPhotos, upload, type Photo } from './order-notify';
import { shift, today, within, type Period } from './reports';
import { shopState, statistics } from './statistics';
import { adminChatIds, telegramCall } from './telegram';

/*
 * Admin panel va Telegram botdagi tahlilchi: ko'rsatkichlarni yig'adi, sun'iy intellekt
 * ularni izohlaydi, so'ralsa grafik va eng ko'p sotilgan buyumlar rasmlari bilan
 * admin chatlariga hisobot yuboradi.
 */

export const PERIODS = ['today', 'yesterday', '7d', '30d'] as const;
export type PeriodKey = (typeof PERIODS)[number];
const LABEL: Record<PeriodKey, string> = { today: 'Bugun', yesterday: 'Kecha', '7d': 'Oxirgi 7 kun', '30d': 'Oxirgi 30 kun' };

export function periodOf(key: PeriodKey): Period {
  const now = today();
  if (key === 'today') return { from: now, to: now };
  if (key === 'yesterday') return { from: shift(now, -1), to: shift(now, -1) };
  return { from: shift(now, key === '7d' ? -6 : -29), to: now };
}

const money = (value: number) => formatPrice(value, 'uz');
const change = (now: number, before: number) => (before ? `${now >= before ? '+' : ''}${Math.round(((now - before) / before) * 100)}%` : now ? 'yangi' : '0');

/** Bir davrning qisqa, AI o'qishi uchun qulay ko'rinishi. */
export async function snapshot(key: PeriodKey) {
  const period = periodOf(key);
  const [stats, designs, newOrders, reviews] = await Promise.all([
    statistics(period),
    db.ringConfiguration.count({ where: { createdAt: within(period) } }),
    db.order.count({ where: { status: 'NEW' } }),
    db.review.count({ where: { status: 'PENDING' } }),
  ]);
  const { now, before } = stats;
  return {
    key, label: LABEL[key], period,
    revenue: now.total, revenueChange: change(now.total, before.total),
    sold: now.sold, placed: now.placed, average: now.average, cancelledPct: Math.round(now.cancelled),
    newCustomers: now.customers, customDesigns: designs, waitingNewOrders: newOrders, pendingReviews: reviews,
    days: now.days.map((d) => ({ day: d.day, total: d.total, count: d.count })),
    top: stats.top.slice(0, 5).map((row) => ({ name: row.name, quantity: row.quantity, total: row.total, image: row.image })),
    categories: stats.categories.slice(0, 5).map((row) => ({ name: row.label, total: row.total, count: row.count })),
    metals: stats.metals.slice(0, 3).map((row) => ({ name: row.label, total: row.total })),
    regions: stats.regions.slice(0, 5).map((row) => ({ name: row.label, total: row.total })),
    statuses: stats.statuses.filter((row) => row.count),
  };
}
type Snapshot = Awaited<ReturnType<typeof snapshot>>;

const facts = (s: Snapshot) => JSON.stringify({ ...s, top: s.top.map(({ image: _image, ...rest }) => rest), days: s.days.length > 1 ? s.days : undefined });

/** Qisqa pul yozuvi: 20,2 mln / 850 ming. */
const short = (value: number) =>
  value >= 1_000_000 ? `${(value / 1_000_000).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} mln` : value >= 1000 ? `${Math.round(value / 1000)} ming` : String(value);
const dm = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}`;

/** Kunlik tushum ustunli grafigi (PNG). */
async function chart(days: Snapshot['days'], title: string, total: number): Promise<Buffer> {
  const [width, height] = [1200, 675];
  const box = { left: 110, right: 1150, top: 190, bottom: 590 };
  const max = Math.max(1, ...days.map((d) => d.total));
  const step = (box.right - box.left) / days.length;
  const bar = Math.max(6, Math.min(56, step * 0.62));
  const y = (value: number) => box.bottom - ((box.bottom - box.top) * value) / max;
  const best = days.reduce((a, b) => (b.total > a.total ? b : a), days[0]!);
  const font = `font-family="Segoe UI, Arial, Helvetica, sans-serif"`;
  const bars = days
    .map((d, i) => {
      const x = box.left + i * step + (step - bar) / 2;
      const top = d.total ? Math.min(y(d.total), box.bottom - 6) : box.bottom - 3;
      const fill = d === best && d.total ? '#b38b4d' : '#191919';
      const label = d === best && d.total ? `<text x="${x + bar / 2}" y="${top - 14}" text-anchor="middle" font-size="24" font-weight="700" fill="#886633" ${font}>${short(d.total)}</text>` : '';
      return `<rect x="${x}" y="${top}" width="${bar}" height="${box.bottom - top}" rx="${Math.min(8, bar / 3)}" fill="${fill}" opacity="${d.total ? 1 : 0.18}"/>${label}`;
    })
    .join('');
  const grid = [0, 0.5, 1]
    .map((f) => {
      const value = max * f;
      return `<line x1="${box.left}" x2="${box.right}" y1="${y(value)}" y2="${y(value)}" stroke="#e6e0d6" stroke-width="2"/><text x="${box.left - 16}" y="${y(value) + 8}" text-anchor="end" font-size="22" fill="#6b6b6b" ${font}>${f ? short(value) : '0'}</text>`;
    })
    .join('');
  // Sanalar: ko'pi bilan 7 ta yozuv, ustma-ust tushmasligi uchun
  const every = Math.max(1, Math.ceil(days.length / 7));
  const dates = days
    .map((d, i) => (i % every === 0 || i === days.length - 1 ? `<text x="${box.left + i * step + step / 2}" y="${box.bottom + 40}" text-anchor="middle" font-size="22" fill="#6b6b6b" ${font}>${dm(d.day)}</text>` : ''))
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
<rect width="100%" height="100%" fill="#faf8f5"/>
<rect x="0" y="0" width="${width}" height="8" fill="#b38b4d"/>
<text x="60" y="78" font-size="26" letter-spacing="5" fill="#886633" ${font}>ROYAL LUXURY · KUNLIK TUSHUM</text>
<text x="60" y="140" font-size="52" font-weight="700" fill="#191919" ${font}>${esc(short(total))} so‘m</text>
<text x="${width - 60}" y="140" text-anchor="end" font-size="28" fill="#6b6b6b" ${font}>${esc(title)}</text>
${grid}${bars}${dates}
<line x1="${box.left}" x2="${box.right}" y1="${box.bottom}" y2="${box.bottom}" stroke="#191919" stroke-width="3"/>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** Admin chatlariga hisobot: grafik, eng ko'p sotilganlar rasmlari va tahlil matni. */
export async function sendReport(key: PeriodKey, analysis: string): Promise<number> {
  if (!env.telegram) throw new Error('TELEGRAM_BOT_TOKEN yo‘q');
  const chats = await adminChatIds();
  if (!chats.length) return 0;
  const s = await snapshot(key);
  // Bitta kunlik hisobotda grafik oxirgi 7 kunni ko'rsatadi, aks holda tanlangan davrni
  const week = s.days.length > 1 ? null : await snapshot('7d');
  const graph = week ? await chart(week.days, `${week.label} (${dm(week.period.from)}–${dm(week.period.to)})`, week.revenue) : await chart(s.days, `${s.label} (${dm(s.period.from)}–${dm(s.period.to)})`, s.revenue);
  const photos: Photo[] = (
    await Promise.all(
      s.top.map(async (row, index) => {
        const data = await loadImage(row.image);
        return data && { data, caption: `${index + 1}. <b>${esc(row.name)}</b>\n${row.quantity} dona · ${money(row.total)}` };
      }),
    )
  ).filter((photo): photo is Photo => Boolean(photo));
  const head = [
    `📊 <b>${s.label}: hisobot</b> (${s.period.from === s.period.to ? s.period.from : `${s.period.from} — ${s.period.to}`})`,
    '',
    `💰 Tushum: <b>${money(s.revenue)}</b> (${s.revenueChange})`,
    `🛍 Sotildi: ${s.sold} ta · berildi: ${s.placed} ta · o‘rtacha chek: ${money(s.average)}`,
    `👤 Yangi mijozlar: ${s.newCustomers} · 💍 konstruktorda dizaynlar: ${s.customDesigns}`,
    `⏳ Kutayotgan yangi buyurtmalar: ${s.waitingNewOrders} · sharhlar: ${s.pendingReviews}`,
  ].join('\n');
  const text = `${head}\n\n🤖 <b>Tahlil</b>\n${esc(analysis).slice(0, 3000)}`;
  for (const chat of chats) {
    try {
      const form = new FormData();
      form.append('chat_id', chat);
      form.append('photo', new Blob([new Uint8Array(graph)], { type: 'image/png' }), 'chart.png');
      form.append('caption', head);
      form.append('parse_mode', 'HTML');
      await upload('sendPhoto', form);
      if (photos.length) await sendPhotos(chat, photos);
      await telegramCall('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
    } catch (error) {
      console.error('[admin-ai] hisobot yuborilmadi', chat, error instanceof Error ? error.message : error);
    }
  }
  return chats.length;
}

const answerSchema = z.strictObject({
  reply: z.string(),
  telegram: z.enum(PERIODS).nullable(),
});

const SYSTEM = (data: Snapshot[], state: Awaited<ReturnType<typeof shopState>>) =>
  [
    'You are the business analyst of ROYAL LUXURY, a gold jewellery shop in Uzbekistan. You talk to the shop owner or a manager in Uzbek (Latin script), unless they write in Russian or English.',
    'Use only the data below (amounts are in Uzbek sum). Be concrete: name the numbers, compare with the previous period (`revenueChange`), point out what sells, what is weak, and give 2-4 practical recommendations. Format: plain text, no markdown (no **, #, tables). Put each fact on its own line starting with \"- \"; separate sections (Natija, Kuchli tomonlar, Zaif tomonlar, Tavsiyalar) with an empty line. Write money like 26 000 000 so‘m.',
    'If they ask to send / post the report or statistics to Telegram (the bot), set `telegram` to the period they mean (today, yesterday, 7d, 30d; default today) and write in `reply` the analysis that will be sent. Otherwise `telegram` is null.',
    'You cannot change products, prices or orders; if asked, explain which admin page does it.',
    '',
    ...data.map((s) => `=== ${s.label} (${s.key}) ===\n${facts(s)}`),
    `=== Do'kon holati (hozir) ===\n${JSON.stringify(state)}`,
  ].join('\n');

/** Admin panel chati. */
export async function askAnalyst(turns: AiTurn[]) {
  const [data, state] = await Promise.all([Promise.all(PERIODS.map(snapshot)), shopState()]);
  const recent = turns.slice(-12);
  while (recent[0]?.role === 'assistant') recent.shift();
  const { data: answer } = await askAi(SYSTEM(data, state), recent, answerSchema, jsonSchemaOf(answerSchema), { effort: 'medium', kind: 'analyst' });
  let sent: number | null = null;
  if (answer.telegram) sent = await sendReport(answer.telegram, answer.reply);
  return { reply: answer.reply, telegram: answer.telegram, sent };
}

/** Botdagi /hisobot buyrug'i: AI bo'lsa tahlil bilan, bo'lmasa faqat raqamlar. */
export async function reportFromBot(key: PeriodKey = 'today') {
  let analysis = 'Sun’iy intellekt ulanmagan: faqat raqamlar.';
  if ((await aiProviders()).length) {
    const [data, state] = await Promise.all([Promise.all(PERIODS.map(snapshot)), shopState()]);
    const { data: answer } = await askAi(SYSTEM(data, state), [{ role: 'user', content: `${LABEL[key]} bo‘yicha qisqa tahlil yoz va Telegramga yubor.` }], answerSchema, jsonSchemaOf(answerSchema), { effort: 'medium', kind: 'analyst' }).catch(() => ({ data: { reply: analysis } }));
    analysis = answer.reply;
  }
  return sendReport(key, analysis);
}
