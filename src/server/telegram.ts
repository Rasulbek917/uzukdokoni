import 'server-only';
import { after } from 'next/server';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import QRCode from 'qrcode';
import { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import type { Locale } from '@/lib/locale';
import { formatPhone, normalizePhone } from '@/lib/phone';
import { parseChatIds } from '@/lib/settings';
import { db } from './db';
import { env } from './env';
import { rateLimit } from './rate-limit';

/*
 * Telegram orqali kirish:
 *   1. Sayt bir martalik havola yaratadi (t.me/bot?start=…), brauzerda esa alohida maxfiy kalit qoladi.
 *   2. Bot raqamni ulashishni so'raydi. Raqam aynan shu Telegram hisobiniki ekani tekshiriladi.
 *   3. Bot 6 xonali kod yuboradi. Kod faqat havolani ochgan brauzerda ishlaydi.
 * Havolaning o'zi bilan kirib bo'lmaydi: begona havolani bosgan odam hisobini berib qo'ymaydi.
 */
const LIFE = 10 * 60_000;
const hash = (value: string) => createHmac('sha256', process.env.AUTH_SECRET ?? '').update(`telegram:${value}`).digest('hex');

/** Bot ulanmagan bo'lsa, ishlab chiqishda sinov oynasi ochiladi. Production'da bunday yo'l yo'q. */
export const telegramTest = !env.telegram && !env.production;
export const telegramAvailable = Boolean(env.telegram) || telegramTest;

type Button = { text: string; request_contact?: true };
type Markup = { keyboard: Button[][]; resize_keyboard: true; one_time_keyboard: true } | { remove_keyboard: true } | { inline_keyboard: { text: string; web_app?: { url: string }; url?: string }[][] };
export type Send = (chatId: number, text: string, markup?: Markup) => Promise<unknown>;

export async function telegramCall<T>(method: string, payload: object = {}, timeout = 15_000): Promise<T> {
  let json: { ok: boolean; result?: T; error_code?: number; description?: string };
  try {
    const response = await fetch(`https://api.telegram.org/bot${env.telegram}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(timeout), cache: 'no-store',
    });
    json = (await response.json()) as typeof json;
  } catch {
    // Asl xato matnida token bo'lishi mumkin: jurnalga yozilmaydi
    throw new ApiError('telegramFailed', 502);
  }
  if (!json.ok) throw new ApiError('telegramFailed', 502, { code: json.error_code, description: json.description });
  return json.result as T;
}

let username: Promise<string> | null = null;
const botName = () =>
  (username ??= telegramCall<{ username: string }>('getMe').then((me) => me.username).catch((error: unknown) => {
    username = null;
    throw error;
  }));

export const sendTelegram: Send = (chat_id, text, reply_markup) => telegramCall('sendMessage', { chat_id, text, parse_mode: 'HTML', reply_markup });

export async function startTelegramLogin(locale: Locale) {
  if (!telegramAvailable) throw new ApiError('telegramOff', 503);
  const [start, secret] = [randomBytes(24).toString('base64url'), randomBytes(24).toString('base64url')];
  const url = telegramTest ? null : `https://t.me/${await botName()}?start=${start}`;
  const expiresAt = new Date(Date.now() + LIFE);
  await db.telegramLogin.create({ data: { startHash: hash(start), secretHash: hash(secret), locale, expiresAt } });
  if (Math.random() < 0.05) void db.telegramLogin.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 24 * 3600_000) } } }).catch(() => {});
  return { secret, url, expiresAt: expiresAt.getTime(), qr: url && (await QRCode.toString(url, { type: 'svg', margin: 0, color: { dark: '#191919', light: '#ffffff' } })), start: telegramTest ? start : null };
}

export async function telegramLoginStatus(secret: string) {
  const login = await db.telegramLogin.findUnique({ where: { secretHash: hash(secret) }, select: { codeHash: true, telegramId: true, usedAt: true, expiresAt: true } });
  if (!login || login.usedAt || login.expiresAt < new Date()) return 'expired';
  return login.codeHash ? 'sent' : login.telegramId ? 'opened' : 'waiting';
}

const TEXT = {
  uz: {
    share: 'ROYAL LUXURY saytiga kirish uchun pastdagi tugma orqali telefon raqamingizni ulashing.\n\nRaqam kabinet ochish va buyurtma bo‘yicha bog‘lanish uchun kerak.', button: 'Raqamni ulashish',
    code: (code: string) => `Kirish kodi: <code>${code}</code>\n\nUni saytdagi maydonga kiriting. Kod 10 daqiqa ishlaydi.\nKodni hech kimga bermang. Agar saytga o‘zingiz kirmayotgan bo‘lsangiz, bu xabarga e’tibor bermang.`,
    welcome: '💍 ROYAL LUXURY ga xush kelibsiz!\n\nUzukni shu yerning o‘zida yarating: katalogdan tanlang yoki noldan yasang, toshlarni o‘zingiz joylang. Pastdagi tugmani bosing.', ring: '💍 Uzuk yaratish', shop: '🛍 Do‘kon',
    old: 'Bu havola eskirgan. Saytdagi kirish sahifasini qayta oching.', open: 'Kirish uchun avval saytdagi «Telegramni ochish» tugmasini bosing:', own: 'Faqat o‘zingizning raqamingizni pastdagi tugma orqali ulashing.', country: 'Hozircha faqat O‘zbekiston raqamlari (+998) bilan ro‘yxatdan o‘tiladi.',
  },
  ru: {
    share: 'Чтобы войти на сайт ROYAL LUXURY, поделитесь номером телефона кнопкой ниже.\n\nНомер нужен для кабинета и связи по заказу.', button: 'Поделиться номером',
    code: (code: string) => `Код для входа: <code>${code}</code>\n\nВведите его на сайте. Код действует 10 минут.\nНикому его не сообщайте. Если вы не входите на сайт, не обращайте внимания на это сообщение.`,
    welcome: '💍 Добро пожаловать в ROYAL LUXURY!\n\nСоздайте кольцо прямо здесь: выберите из каталога или соберите с нуля и расставьте камни сами. Нажмите кнопку ниже.', ring: '💍 Создать кольцо', shop: '🛍 Магазин',
    old: 'Эта ссылка устарела. Откройте страницу входа на сайте заново.', open: 'Сначала нажмите «Открыть Telegram» на сайте:', own: 'Поделитесь только своим номером, кнопкой ниже.', country: 'Пока регистрация доступна только с номерами Узбекистана (+998).',
  },
  en: {
    share: 'To sign in to ROYAL LUXURY, share your phone number with the button below.\n\nWe need it for your account and to contact you about orders.', button: 'Share my number',
    code: (code: string) => `Sign-in code: <code>${code}</code>\n\nEnter it on the website. It works for 10 minutes.\nDo not give it to anyone. If you are not signing in, ignore this message.`,
    welcome: '💍 Welcome to ROYAL LUXURY!\n\nCreate a ring right here: pick one from the catalogue or build it from scratch and place the stones yourself. Tap the button below.', ring: '💍 Create a ring', shop: '🛍 Shop',
    old: 'This link has expired. Open the sign-in page on the website again.', open: 'First press “Open Telegram” on the website:', own: 'Please share only your own number, with the button below.', country: 'For now you can register only with numbers from Uzbekistan (+998).',
  },
} satisfies Record<Locale, unknown>;
const miniApp = () => env.siteUrl.startsWith('https://');
const textFor = (locale: string | null | undefined) => TEXT[locale === 'ru' || locale === 'en' ? locale : 'uz'];
const contactKeyboard = (label: string): Markup => ({ keyboard: [[{ text: label, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true });

const updateSchema = z.object({
  message: z.object({
    chat: z.object({ id: z.number(), type: z.string() }),
    from: z.object({ id: z.number(), is_bot: z.boolean().optional(), first_name: z.string().optional(), last_name: z.string().optional(), username: z.string().optional(), language_code: z.string().optional() }),
    text: z.string().optional(),
    contact: z.object({ phone_number: z.string(), user_id: z.number().optional() }).optional(),
  }),
});

/** Webhook, mahalliy so'rab turish va sinov oynasi bir xil shu yo'ldan o'tadi. */
export async function handleTelegramUpdate(raw: unknown, send: Send = sendTelegram): Promise<void> {
  const parsed = updateSchema.safeParse(raw);
  if (!parsed.success) return;
  const { chat, from, text, contact } = parsed.data.message;
  if (from.is_bot) return;
  const command = text?.trim() ?? '';
  // /id istalgan chatda ishlaydi: admin o'z (yoki guruh) ID sini shu yo'l bilan bilib oladi
  if (/^\/id(@\w+)?$/i.test(command)) {
    const admin = await isAdminChat(chat.id);
    return void (await send(chat.id, `Chat ID: <code>${chat.id}</code>\n\n${admin ? '✅ Bu chat admin sifatida ulangan. Yangi buyurtmalar shu yerga keladi.' : 'Shu raqamni admin panel → Matn va sozlamalar → «Telegram xabarnoma» bo‘limiga yozing va saqlang.'}`));
  }
  // /hisobot [kecha|7|30]: admin chatiga grafik va rasmlar bilan tahliliy hisobot
  const report = /^\/hisobot(?:@\w+)?(?:\s+(\S+))?$/i.exec(command);
  if (report && (await isAdminChat(chat.id))) {
    const arg = report[1]?.toLowerCase();
    const key = arg === 'kecha' ? 'yesterday' : arg === '7' ? '7d' : arg === '30' ? '30d' : 'today';
    await send(chat.id, '⏳ Hisobot tayyorlanmoqda…');
    const job = import('./admin-ai').then(({ reportFromBot }) => reportFromBot(key)).catch((error) => console.error('[telegram] hisobot', error));
    // Webhook javobi kutib qolmasin: ish javobdan keyin davom etadi
    try {
      after(job);
    } catch {
      void job;
    }
    return;
  }
  if (chat.type !== 'private') return;
  if (!contact && !/^\/start [\w-]{32}$/.test(command) && (await isAdminChat(chat.id)))
    return void (await send(chat.id, `👑 Salom, admin! Siz ROYAL LUXURY boti administratorisiz.\n\nYangi buyurtma tushishi bilan rasmi, narxi va mijoz ma’lumotlari shu yerga keladi.\n📊 /hisobot — bugungi tahlil (/hisobot kecha, /hisobot 7, /hisobot 30)\nChat ID: <code>${chat.id}</code>`, { remove_keyboard: true }));
  const open = { usedAt: null, expiresAt: { gt: new Date() } };
  const telegramId = BigInt(from.id);

  if (contact) {
    const login = await db.telegramLogin.findFirst({ where: { ...open, telegramId }, orderBy: { createdAt: 'desc' } });
    const t = textFor(login?.locale ?? from.language_code);
    if (!login) return void (await send(chat.id, t.old, { remove_keyboard: true }));
    // Telefon kitobidagi boshqa odamning raqami ham «contact» bo'lib keladi: user_id mos kelishi shart
    if (contact.user_id !== from.id) return void (await send(chat.id, t.own, contactKeyboard(t.button)));
    const phone = normalizePhone(contact.phone_number);
    if (!phone) return void (await send(chat.id, t.country, { remove_keyboard: true }));
    await db.telegramLogin.update({ where: { id: login.id }, data: { phone } });
    return issue(login.id, login.locale, chat.id, from.id, send);
  }

  const start = /^\/start ([\w-]{32})$/.exec(text?.trim() ?? '')?.[1];
  if (!start) {
    const t = textFor(from.language_code);
    // Mini app faqat https manzilda ochiladi; mahalliy ishda eski kirish matni qoladi
    if (miniApp()) {
      const path = (page: string) => ({ web_app: { url: `${env.siteUrl}${from.language_code === 'ru' || from.language_code === 'en' ? `/${from.language_code}` : ''}${page}` } });
      return void (await send(chat.id, t.welcome, { inline_keyboard: [[{ text: t.ring, ...path('/custom-ring') }], [{ text: t.shop, ...path('') }]] }));
    }
    return void (await send(chat.id, `${t.open}\n${env.siteUrl}/login`));
  }
  const login = await db.telegramLogin.findFirst({ where: { ...open, startHash: hash(start), OR: [{ telegramId: null }, { telegramId }] } });
  if (!login) return void (await send(chat.id, textFor(from.language_code).old));
  const name = [from.first_name, from.last_name].filter(Boolean).join(' ').trim().slice(0, 80) || null;
  // Havolani birinchi ochgan hisob egallaydi, ikkinchisi almashtira olmaydi
  const { count } = await db.telegramLogin.updateMany({ where: { id: login.id, OR: [{ telegramId: null }, { telegramId }] }, data: { telegramId, name, username: from.username ?? null } });
  if (!count) return;
  const t = textFor(login.locale);
  if (await db.user.count({ where: { telegramId, phone: { not: null } } })) return issue(login.id, login.locale, chat.id, from.id, send);
  await send(chat.id, t.share, contactKeyboard(t.button));
}

async function issue(id: string, locale: string, chatId: number, telegramId: number, send: Send) {
  await rateLimit(`telegram-code:${telegramId}`, 12, 3600);
  const code = String(randomInt(100_000, 1_000_000));
  await db.telegramLogin.update({ where: { id }, data: { codeHash: hash(`${id}:${code}`), attempts: 0 } });
  await send(chatId, textFor(locale).code(code), { remove_keyboard: true });
}

/** Kodni tekshiradi va foydalanuvchini topadi: Telegram hisobi, keyin raqam bo'yicha; bo'lmasa yangisini ochadi. */
export async function verifyTelegramLogin(secret: string, code: string) {
  const login = await db.telegramLogin.findFirst({ where: { secretHash: hash(secret), usedAt: null, expiresAt: { gt: new Date() } } });
  if (!login?.codeHash || !login.telegramId) return null;
  const tried = await db.telegramLogin.updateMany({ where: { id: login.id, usedAt: null, attempts: { lt: 5 } }, data: { attempts: { increment: 1 } } });
  if (!tried.count || !timingSafeEqual(Buffer.from(login.codeHash), Buffer.from(hash(`${login.id}:${code}`)))) return null;
  const used = await db.telegramLogin.updateMany({ where: { id: login.id, usedAt: null }, data: { usedAt: new Date() } });
  if (used.count !== 1) return null;
  const { telegramId, phone, name, username: telegramUsername, locale } = login;
  const link = { telegramId, telegramUsername };
  const known = await db.user.findUnique({ where: { telegramId } });
  if (known) return db.user.update({ where: { id: known.id }, data: { telegramUsername } });
  if (!phone) return null;
  return db.user.upsert({ where: { phone }, update: link, create: { ...link, phone, name, locale } });
}

/** Sinov oynasi: botga /start va raqam yuborilgandek ishlaydi, javob ekranga qaytadi. */
export async function simulateTelegram(start: string, phone: string) {
  if (!telegramTest) throw new ApiError('notFound', 404);
  const id = Number(phone.slice(1));
  const message = { chat: { id, type: 'private' }, from: { id, language_code: 'uz' } };
  let reply = '';
  const send: Send = async (_, text) => { reply = text; };
  await handleTelegramUpdate({ message: { ...message, text: `/start ${start}` } }, send);
  if (!/<code>/.test(reply)) await handleTelegramUpdate({ message: { ...message, contact: { phone_number: phone, user_id: id } } }, send);
  const code = /<code>(\d{6})<\/code>/.exec(reply)?.[1];
  if (!code) throw new ApiError('telegramExpired', 410);
  return { code, phone: formatPhone(phone) };
}

/** Admin panelda yozilgan chat ID lar. */
export async function adminChatIds() {
  const row = await db.siteSettings.findUnique({ where: { key: 'telegram' } });
  const value = (row?.value as { adminChatIds?: unknown } | null)?.adminChatIds;
  return parseChatIds(typeof value === 'string' ? value : '');
}
const isAdminChat = async (chatId: number) => (await adminChatIds()).includes(String(chatId));

export const webhookSecret = () => hash('webhook').slice(0, 48);

/** Server ishga tushganda: https manzilda webhook ulanadi, mahalliy manzilda xabarlar so'rab olinadi. */
export async function connectTelegram() {
  if (!env.telegram) return;
  const shared = globalThis as unknown as { telegramStarted?: boolean };
  if (shared.telegramStarted) return;
  shared.telegramStarted = true;
  const allowed_updates = ['message'];
  if (env.siteUrl.startsWith('https://')) {
    // Vercel har yangi nusxada shu yerdan o'tadi: webhook allaqachon to'g'ri bo'lsa, Telegram'ni qayta bezovta qilmaymiz
    // (tez-tez setWebhook chaqirilsa, Telegram «Too Many Requests» bilan rad etadi)
    const url = `${env.siteUrl}/api/telegram/webhook`;
    const current = await telegramCall<{ url?: string }>('getWebhookInfo').catch(() => null);
    if (current?.url === url) return;
    await telegramCall('setWebhook', { url, secret_token: webhookSecret(), allowed_updates }).catch((error: unknown) =>
      console.error('[telegram] webhook ulanmadi:', error instanceof ApiError ? error.code : 'xato', '— tokenni va NEXT_PUBLIC_SITE_URL ni tekshiring'),
    );
    // Chat pastidagi «Menu» tugmasi mini app'ni (uzuk yaratish) ochadi
    await telegramCall('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Uzuk yaratish', web_app: { url: `${env.siteUrl}/custom-ring` } } }).catch(() => console.error('[telegram] mini app tugmasi o‘rnatilmadi'));
    return;
  }
  console.log(`[telegram] @${await botName().catch(() => '? (token noto‘g‘ri yoki internet yo‘q)')} xabarlarini kutmoqda`);
  let offset = 0;
  for (;;) {
    try {
      const updates = await telegramCall<{ update_id: number }[]>('getUpdates', { offset, timeout: 25, allowed_updates }, 35_000);
      for (const update of updates) {
        offset = update.update_id + 1;
        await handleTelegramUpdate(update).catch((error: unknown) => console.error('[telegram] xabar qayta ishlanmadi:', error instanceof ApiError ? error.code : error));
      }
    } catch (error) {
      const code = ((error as ApiError).details as { code?: number } | undefined)?.code;
      if (code === 401 || code === 404) return console.error('[telegram] TELEGRAM_BOT_TOKEN noto‘g‘ri');
      if (code === 409) console.error('[telegram] bot boshqa joyda ishlayapti (webhook yoki ikkinchi server). Mahalliy ish uchun alohida bot oching.');
      await new Promise((resolve) => setTimeout(resolve, code === 409 ? 30_000 : 5_000));
    }
  }
}
