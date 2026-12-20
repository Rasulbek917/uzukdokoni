# ROYAL LUXURY

O‘zbekiston uchun oltin uzuk, bilaguzuk va zanjirlar internet-do‘koni: katalog, 360°/3D ko‘rish, uzuk konstruktori, savat, buyurtma, mijoz kabineti va boshqaruv paneli. Uch tilda: o‘zbekcha (asosiy), ruscha, inglizcha.

**Texnologiyalar:** Next.js 16 (App Router), React 19, TypeScript strict, Tailwind 4, Motion, Embla, Zustand, TanStack Query, React Hook Form + Zod, PostgreSQL + Prisma 7, Auth.js, Three.js / React Three Fiber.

## Mahalliy ishga tushirish

Node.js 22.16 yoki yangiroq kerak. PostgreSQL o‘rnatish shart emas, loyiha o‘zi bilan olib yuradi.

```bash
npm install
npm run env:init      # .env yaratadi, maxfiy kalitlarni o‘zi to‘ldiradi
npm run db:local      # alohida terminalda ochiq tursin
npm run db:migrate
npm run db:seed       # 78 ta namuna buyum (50 uzuk, 12 bilaguzuk, 16 zanjir va kulon), kategoriyalar, bannerlar, konstruktor narxlari
npm run admin:create -- --email=siz@example.com --name="Ismingiz" --phone=901234567
npm run dev
```

Sayt: <http://localhost:3000>. Kirish oynasi bitta: <http://localhost:3000/login>. Xodim u yerdan to‘g‘ri panelga, mijoz kabinetiga tushadi.

O‘z PostgreSQL serveringiz bo‘lsa, `db:local` o‘rniga `.env` dagi `DATABASE_URL` ni almashtiring.

### Admin yaratish

`admin:create` parolni terminalda so‘raydi (kamida 10 belgi). Shu buyruqni mavjud email bilan qayta ishlatsangiz, parol va rol yangilanadi. Admin email yoki telefon va parol bilan kiradi. `--phone` berilgan bo‘lsa, shu raqamdagi Telegram orqali ham kira oladi.

| Rol | Nimalarga ruxsat |
|---|---|
| `SUPER_ADMIN` | Hammasi, jumladan xodimlar va harakatlar jurnali |
| `ADMIN` | Mahsulotlar, kontent, konstruktor, hisobotlar, buyurtmalar |
| `MANAGER` | Buyurtmalar, mijozlar, statistika. Pasport raqamining faqat oxirgi belgilari ko‘rinadi |

### Telegram orqali kirish

1. Telegramda @BotFather’ga `/newbot` yozing, nom va username bering.
2. Bergan tokenni `.env` dagi `TELEGRAM_BOT_TOKEN=` ga qo‘ying va serverni qayta ishga tushiring. Tokenni hech kimga yubormang.

**Buyurtma xabarnomasi.** Admin botga `/id` yozadi, kelgan raqamni admin panel → «Matn va sozlamalar» → «Telegram xabarnoma» ga qo‘yib saqlaydi (bir nechta bo‘lsa vergul bilan; guruh ID si `-100…` bilan boshlanadi, bot guruhga qo‘shilgan bo‘lishi kerak). Shundan keyin bot bu chatni admin deb taniydi va har yangi buyurtmada mahsulot rasmlari, narxi, mijoz ismi, telefoni, manzili va jami summani yuboradi.

**AI hisobot.** Admin chatida `/hisobot` (yoki `/hisobot kecha`, `/hisobot 7`, `/hisobot 30`) yozilsa, bot tushum grafigi, eng ko‘p sotilgan buyumlar rasmlari va sun’iy intellekt tahlilini yuboradi. Xuddi shuni admin panel → «AI tahlilchi» sahifasida «bugun analiz qil va Telegramga yubor» deb so‘rab ham qilsa bo‘ladi.

Mijoz saytda «Telegramni ochish»ni bosadi, botda raqamini ulashadi va kelgan 6 xonali kodni saytga yozadi. Kod 10 daqiqa va faqat so‘ragan brauzerda ishlaydi. `NEXT_PUBLIC_SITE_URL` `https://` bo‘lsa, webhook o‘zi ulanadi. Aks holda bot xabarlarni server so‘rab turadi. Bitta tokenni bir vaqtda ikkita serverda ishlatmang.

### Pasport ma’lumotlari

Ro‘yxatdan o‘tgach so‘raladi, mijoz keyinga qoldirishi yoki profilida o‘chirishi mumkin. Bazada AES-256-GCM bilan shifrlangan holda turadi. Kalit `PII_KEY` da, uni `npm run env:init` yaratadi.

- **`PII_KEY` ning nusxasini xavfsiz joyda saqlang.** Yo‘qolsa yoki almashsa, saqlangan pasportlar ochilmaydi. Hostingga ham aynan shu kalitni qo‘ying. Kalit bo‘lmasa, pasport so‘ralmaydi.
- To‘liq raqamni faqat `ADMIN` va `SUPER_ADMIN` ochadi, har bir ochish «Amallar tarixi»ga yoziladi.
- O‘zbekiston qonuni fuqarolarning shaxsiy ma’lumotlarini mamlakat ichidagi serverda saqlashni va bazani ro‘yxatdan o‘tkazishni talab qilishi mumkin. Neon va Vercel serverlari chet elda. Ishga tushirishdan oldin yurist bilan aniqlashtiring.

## Production: Vercel + Neon

1. Neon’da baza oching, ulanish manzilini oling.
2. Vercel build’i jadvallarni o‘zi yaratadi (`prisma migrate deploy`) va baza butunlay bo‘sh bo‘lsa namunaviy mahsulotlarni bir marta yozadi. Qo‘lda qilmoqchi bo‘lsangiz: kompyuteringizda `DATABASE_URL` ni Neon manziliga qo‘yib, `npm run db:migrate` ni yurgizing. `npm run db:seed` namunaviy mahsulotlarni qo‘shadi. Uzoqdagi bazada bir necha daqiqa oladi: oxirida «Tayyor: jami 78 ta buyum» chiqquncha to‘xtatmang, uzilib qolsa qayta yurgizing. `npm run admin:create` bilan o‘zingizga kirish yarating.
3. Vercel’da loyihani ulang va quyidagi o‘zgaruvchilarni kiriting. Majburiylari: `DATABASE_URL`, `AUTH_SECRET`, `PII_KEY`, `NEXT_PUBLIC_SITE_URL`, `S3_*`. Mijozlar ro‘yxatdan o‘tishi uchun `TELEGRAM_BOT_TOKEN` va (yoki) `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` ham kerak: mahalliy `.env` Vercel’ga o‘tmaydi.
4. Deploy qiling. `npm run build` sahifalarni bazadan yig‘adi, shuning uchun baza build vaqtida ochiq va migratsiya qilingan bo‘lishi shart.

Keyingi yangilanishlarda sxema o‘zgargan bo‘lsa, deploydan oldin `npm run db:migrate` ni yurgizing.

Vercel bitta so‘rovga 4,5 MB gacha ruxsat beradi. Katta rasmlarni panel o‘zi kichraytirib yuboradi, lekin video va GLB fayllarni shu hajmdan kichik qilib tayyorlang. Oddiy serverda (VPS) video 60 MB, GLB 25 MB gacha yuklanadi.

### VPS’da

```bash
npm ci && npm run db:migrate && npm run build && npm run start
```

Oldiga HTTPS bilan nginx yoki Caddy qo‘ying. S3 sozlanmasa, yuklangan fayllar `public/uploads` papkasida turadi: uni zaxira nusxaga qo‘shing.

## Tashqi xizmatlar kalitlari

Kalit bo‘lmasa, xizmat o‘chiq yoki sinov rejimida ishlaydi va buni sayt ochiq ko‘rsatadi.

| Xizmat | O‘zgaruvchilar | Kalit bo‘lmaganda |
|---|---|---|
| SMS (Eskiz) | `SMS_PROVIDER=eskiz`, `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`, `ESKIZ_FROM` | Ishlab chiqishda kod sahifada chiqadi. Production’da telefon orqali kirish o‘chiq, mehmon sifatida buyurtma ishlaydi |
| Telegram orqali kirish | `TELEGRAM_BOT_TOKEN` | Ishlab chiqishda belgilangan sinov oynasi chiqadi. Production’da bu usul ko‘rinmaydi |
| Google orqali kirish | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Tugma ko‘rinmaydi |
| Sun’iy intellekt (saytdagi yordamchi, uzukni so‘z bilan yaratish, AI tahlilchi) | `ANTHROPIC_API_KEY` (Claude) va (yoki) `GEMINI_API_KEY`, `GEMINI_MODEL` | Yon tomondagi AI tugmasi va «So‘z bilan tushuntiring» oynasi ko‘rinmaydi. Qaysi xizmat ishlashini admin panel → Sun’iy intellekt bo‘limida tanlaysiz |
| Click | `CLICK_SERVICE_ID`, `CLICK_MERCHANT_ID`, `CLICK_SECRET_KEY` | Sinov rejimi |
| Payme, bank kartasi | `PAYME_MERCHANT_ID`, `PAYME_KEY` | Sinov rejimi |
| Uzum Bank | Adapter hali yo‘q, shartnoma hujjatlari kerak | Sinov rejimi |
| Fayl ombori (S3, R2) | `S3_*` | Mahalliy diskka yoziladi. Vercel’da fayl yuklash ishlamaydi |
| Redis | `REDIS_URL` | So‘rov cheklovi PostgreSQL orqali ishlaydi |

Provayder kabinetida ko‘rsatiladigan manzillar:

- Google redirect: `{SITE_URL}/api/auth/callback/google`
- Click Prepare va Complete: `{SITE_URL}/api/payments/click`
- Payme: `{SITE_URL}/api/payments/payme`, hisob maydoni `order_id` (buyurtma raqami)

Sinov to‘lovlari production’da umuman ko‘rinmaydi (`PAYMENTS_SANDBOX=true` faqat staging uchun). Buyurtma faqat Click yoki Payme imzolangan so‘rovi kelganda yoki xodim naqd pulni tasdiqlaganda «to‘langan» bo‘ladi.

## 360° va 3D materiallar

Har bir mahsulot sahifasida (Panel → Mahsulotlar) ikki xil material yuklanadi:

- **360° kadrlar:** uzuk atrofida teng burchakda olingan kamida 12 ta (tavsiya: 36 yoki 72) surat. Fayl nomidagi raqam tartibni belgilaydi (`01.jpg`, `02.jpg` …).
- **GLB model:** bitta fayl, o‘lcham birligi muhim emas: sayt modelni o‘zi sahnaga moslaydi. Meshopt siqilishi qo‘llab-quvvatlanadi, Draco esa yo‘q.

Material bo‘lmasa, 360° tugmasi ko‘rinmaydi: bitta suratni aylantirib, 360° deb ko‘rsatilmaydi. Konstruktor modellariga ham GLB yuklash mumkin (Panel → Uzuk modellari). GLB yo‘q bo‘lsa, model kod orqali quriladi.

Namuna suratlar, kadrlar va GLB fayllar `src/three` dagi modeldan render qilingan: `node scripts/render-images.mjs` (dev server va Google Chrome kerak).

## Tekshirish

```bash
npm run lint
npm run typecheck
npm test              # narx, telefon, savat, tarjimalar, pasport shifri, Click va Payme webhook’lari
npm run test:e2e      # dev serverga qarshi (kompyuter va telefon), Google Chrome kerak
```

E2E testlar faqat mahalliy bazada ishlaydi va boshqa manzilni rad etadi. Ular bazada sinov buyurtmalari qoldiradi. `admin@e2e.test` va `menejer@e2e.test` xodimlari har safar yangi tasodifiy parol bilan yaratiladi. Birinchi yurish sekin: dev server sahifalarni birinchi ochilishda kompilyatsiya qiladi.

Sayt 3000-portda ishlab turgan bo‘lsa, build’ni yonida tekshirish mumkin: `NEXT_DIST_DIR=.local/build-check npm run build`.

Oxirgi natija (2026-12-15, Windows 11, Node 26):

| Tekshiruv | Natija |
|---|---|
| ESLint, TypeScript, production build | xatosiz |
| Unit testlar | 28/28 |
| E2E: kompyuter | 25/25 |
| E2E: telefon | 5/5 |
| Kenglik 320–2560 px | 8 ta asosiy sahifa yon tomonga toshmaydi |
| Bosh sahifa, 4 barobar sekinlashtirilgan protsessor | JS 292 KB, LCP 2,5 s, CLS 0, Three.js yuklanmaydi |

## Papkalar

```
prisma/               sxema, migratsiya, namuna ma’lumotlar
public/media/         namuna suratlar, 360° kadrlar, GLB
scripts/              .env, mahalliy baza, admin yaratish, render
src/app/[locale]/     vitrina sahifalari
src/app/admin/        boshqaruv paneli
src/app/api/          API: katalog, savat, buyurtma, to‘lov webhook’lari, panel
src/components/       interfeys qismlari
src/lib/              mijoz va server uchun umumiy qoidalar (narx, tekshiruv, filtr)
src/server/           faqat server: baza, kirish, to‘lov, SMS, fayl ombori
src/three/            uzuk, bilaguzuk va zanjir geometriyasi, materiallar, GLB yuklash
src/messages/         uz, ru, en matnlar
tests/, e2e/          unit va brauzer testlari
```

Konstruktor narxi `src/lib/ring-config.ts` da hisoblanadi. Brauzer uni jonli ko‘rsatish uchun, server esa buyurtmadan oldin bazadagi koeffitsiyentlar bilan qayta hisoblash uchun ishlatadi.

## Ishga tushirishdan oldin

- Namunaviy mahsulotlar, narxlar, do‘kon manzillari va telefonni haqiqiysiga almashtiring (Panel → Mahsulotlar, Do‘konlar, Sozlamalar).
- Kafolat, qaytarish, yetkazib berish va maxfiylik matnlarini yuristga ko‘rsating. Hozirgilari namunaviy.
- Oltin va tosh narxlarini yangilang (Panel → Oltin narxi, Toshlar).
