import type { Localized } from './locale';

export const INFO_PAGES = ['delivery', 'warranty', 'size-guide', 'care', 'privacy'] as const;
export type InfoPage = (typeof INFO_PAGES)[number];

/*
 * Axborot sahifalarining boshlang'ich matni. Admin paneldan («Sozlamalar») o'zgartiriladi.
 * Belgilash: «## sarlavha», «- ro'yxat», bo'sh qator — yangi xatboshi. {courierPrice} kabi qiymatlar sozlamalardan olinadi.
 */
export const INFO_DEFAULTS: Record<InfoPage, Localized> = {
  delivery: {
    uz: `## Yetkazib berish
- Toshkent bo‘ylab kuryer: {courierDays}, {courierPrice}
- Viloyatlarga: {regionalDays}, {regionalPrice}
- {freeFrom} dan yuqori buyurtmalar bepul yetkaziladi
- Do‘kondan olib ketish bepul

Muddat buyurtma tasdiqlangan kundan hisoblanadi. Kuryer yo‘lga chiqishdan oldin qo‘ng‘iroq qiladi.

## To‘lov
Buyurtma berishda mavjud to‘lov usullari ko‘rsatiladi: naqd, Click, Payme, Uzum yoki bank kartasi. Karta ma’lumotlari to‘lov tizimining o‘z sahifasida kiritiladi, biz ularni ko‘rmaymiz va saqlamaymiz.

## Maxsus uzuk
Konstruktorda yaratilgan uzuk buyurtma tasdiqlangandan keyin yasaladi. Tayyorlash muddati: {productionDays}. Ish boshlanishidan oldin menejer o‘lcham, tosh va yakuniy narxni siz bilan kelishadi.`,
    ru: `## Доставка
- Курьер по Ташкенту: {courierDays}, {courierPrice}
- В регионы: {regionalDays}, {regionalPrice}
- Заказы от {freeFrom} доставляем бесплатно
- Самовывоз из магазина бесплатный

Срок считается со дня подтверждения заказа. Перед выездом курьер позвонит.

## Оплата
При оформлении показаны доступные способы: наличные, Click, Payme, Uzum или банковская карта. Данные карты вводятся на странице платёжной системы, мы их не видим и не храним.

## Кольцо на заказ
Кольцо из конструктора изготавливается после подтверждения заказа. Срок изготовления: {productionDays}. До начала работы менеджер согласует с вами размер, камень и окончательную цену.`,
    en: `## Delivery
- Courier in Tashkent: {courierDays}, {courierPrice}
- Other regions: {regionalDays}, {regionalPrice}
- Orders over {freeFrom} are delivered free
- Store pickup is free

Timing starts on the day the order is confirmed. The courier calls before setting off.

## Payment
Checkout shows the available methods: cash, Click, Payme, Uzum or a bank card. Card details are entered on the payment provider’s own page; we never see or store them.

## Made to order
A ring built in the designer is made after the order is confirmed. Production time: {productionDays}. Before work starts, a manager agrees the size, stone and final price with you.`,
  },
  warranty: {
    uz: `## Kafolat
Har bir uzuk bilan probasi, vazni va toshi yozilgan hujjat beriladi. Kafolat zargarlik ishidagi nuqsonlarga tegishli: tosh o‘rnidan qo‘zg‘alishi, kavshar joyi ochilishi, qulf yoki changak bo‘shashi.

Kafolatga kirmaydi:
- urilish, ezilish yoki qattiq chizilish izlari
- kimyoviy moddalar ta’siri
- boshqa ustaxonada qilingan ta’mir

## Almashtirish va qaytarish
Olgan zahoti uzukni ko‘zdan kechiring. Nuqson ko‘rsangiz yoki o‘lcham to‘g‘ri kelmasa, uzukni taqmasdan bizga qo‘ng‘iroq qiling: tekshirib, ta’mirlash, almashtirish yoki pulni qaytarish tartibini kelishamiz.

Gravyurali va konstruktorda sizga atab yasalgan uzuklar faqat ishlab chiqarish nuqsoni bo‘lganda almashtiriladi.

## Murojaat uchun
Buyurtma raqami va uzukning suratini tayyorlab qo‘ying, shunda javob tezroq bo‘ladi.`,
    ru: `## Гарантия
К каждому кольцу прилагается документ с пробой, весом и камнем. Гарантия распространяется на дефекты ювелирной работы: подвижность камня, раскрытие пайки, ослабление крапана.

Гарантия не распространяется на:
- следы ударов, деформации и глубокие царапины
- воздействие химических веществ
- ремонт в другой мастерской

## Обмен и возврат
Осмотрите кольцо сразу при получении. Если заметили дефект или не подошёл размер, не носите кольцо и позвоните нам: проверим изделие и согласуем ремонт, обмен или возврат денег.

Кольца с гравировкой и сделанные по вашему дизайну обмениваются только при производственном дефекте.

## Что подготовить
Номер заказа и фото кольца — так мы ответим быстрее.`,
    en: `## Warranty
Every ring comes with a document stating its fineness, weight and stone. The warranty covers defects in workmanship: a stone that moves, an opened solder joint or a loose prong.

It does not cover:
- marks from impact, bending or deep scratches
- exposure to chemicals
- repairs made by another workshop

## Exchanges and returns
Check the ring as soon as you receive it. If you see a defect or the size is wrong, do not wear it and call us: we will inspect it and agree on a repair, exchange or refund.

Engraved rings and rings made to your own design are exchanged only for a manufacturing defect.

## What to prepare
Have your order number and a photo of the ring ready so we can answer faster.`,
  },
  'size-guide': {
    uz: `## Uyda o‘lchash
- Ingichka qog‘oz tasmasini barmoq asosiga o‘rang
- Uchlari tutashgan joyni belgilang va tasmani chizg‘ichda o‘lchang
- Chiqqan millimetrni pastdagi maydonga yozing

Kechqurun o‘lchang: barmoqlar ertalab va sovuqda ingichkaroq bo‘ladi. Bo‘g‘im yo‘g‘on bo‘lsa, uning aylanasini ham o‘lchab, ikkisining o‘rtasini oling.

## Uzuk eni ham ta’sir qiladi
Halqa 5 mm yoki undan keng bo‘lsa, odatdagidan yarim o‘lcham kattasi qulayroq turadi.

Ishonchingiz komil bo‘lmasa, do‘konga keling yoki menejerdan so‘rang: uzuk yasalishidan oldin o‘lchamni birga aniqlaymiz.`,
    ru: `## Как измерить дома
- Оберните узкую полоску бумаги вокруг основания пальца
- Отметьте место стыка и измерьте полоску линейкой
- Впишите миллиметры в поле ниже

Измеряйте вечером: утром и на холоде пальцы тоньше. Если сустав широкий, измерьте и его и возьмите среднее.

## Ширина кольца тоже важна
Если кольцо шириной 5 мм и больше, удобнее на полразмера крупнее обычного.

Если сомневаетесь, приходите в магазин или спросите менеджера: уточним размер до изготовления.`,
    en: `## Measuring at home
- Wrap a thin strip of paper around the base of your finger
- Mark where the ends meet and measure the strip with a ruler
- Enter the millimetres in the field below

Measure in the evening: fingers are slimmer in the morning and in the cold. If your knuckle is wide, measure it too and take the middle value.

## Band width matters
For a band 5 mm or wider, half a size larger is usually more comfortable.

If you are unsure, visit a store or ask a manager: we check the size with you before the ring is made.`,
  },
  care: {
    uz: `## Har kuni
- Uzukni parfyum va krem surtilgandan keyin taqing
- Sport, tozalash va basseyndan oldin yechib qo‘ying: xlor oltin qotishmasiga zarar yetkazadi
- Har bir taqinchoqni alohida yumshoq qopchada saqlang

## Uyda tozalash
Iliq suvga ozgina yumshoq sovun soling, uzukni 10 daqiqa ushlang, yumshoq cho‘tka bilan tosh ostini tozalang, chaying va tuksiz mato bilan arting.

Zumrad uchun ultratovush va issiq suv ishlatmang: tosh yorilishi mumkin.

## Yiliga bir marta
Toshli uzukni ustaga ko‘rsating: changaklar tekshiriladi va yuzasi yangilanadi. Oq oltin vaqt o‘tib sarg‘ayishi tabiiy, rodiy qoplamasi uni asl holiga qaytaradi.`,
    ru: `## Каждый день
- Надевайте кольцо после парфюма и крема
- Снимайте перед спортом, уборкой и бассейном: хлор вредит золотому сплаву
- Храните каждое украшение отдельно в мягком мешочке

## Чистка дома
Добавьте в тёплую воду немного мягкого мыла, подержите кольцо 10 минут, очистите под камнем мягкой щёткой, ополосните и протрите тканью без ворса.

Для изумруда не используйте ультразвук и горячую воду: камень может треснуть.

## Раз в год
Покажите кольцо с камнем мастеру: он проверит крапаны и обновит поверхность. Белое золото со временем желтеет, это естественно; родиевое покрытие возвращает цвет.`,
    en: `## Every day
- Put the ring on after perfume and cream
- Take it off for sport, cleaning and the pool: chlorine harms gold alloy
- Keep each piece separately in a soft pouch

## Cleaning at home
Add a little mild soap to warm water, leave the ring for 10 minutes, brush gently under the stone, rinse and dry with a lint-free cloth.

Do not use ultrasound or hot water on an emerald: the stone can crack.

## Once a year
Show a ring with a stone to a jeweller: the prongs are checked and the surface refreshed. White gold yellows over time, which is natural; rhodium plating restores the colour.`,
  },
  privacy: {
    uz: `## Qanday ma’lumot olamiz
- Buyurtma uchun: ism, telefon raqami, yetkazish manzili
- Kabinet uchun: Telegram hisobingizdagi ism va telefon raqami yoki Google hisobidagi ism va email
- Rozi bo‘lsangiz: pasport ma’lumoti (F.I.Sh., tug‘ilgan sana, seriya va raqam, JSHSHIR, berilgan sana)
- Konstruktorda saqlangan uzuk parametrlari

## Nima uchun
Faqat buyurtmani bajarish, siz bilan bog‘lanish va buyurtma holatini bildirish uchun. Ma’lumotni reklama uchun uchinchi tomonga bermaymiz.

## Kimga beramiz
Kuryerga — manzil va telefon. To‘lov tizimiga — buyurtma raqami va summasi. SMS xizmatiga — tasdiqlash kodi yuboriladigan raqam. Telegram orqali kirsangiz, kod Telegram boti orqali keladi.

## Pasport ma’lumoti
Buyurtmani rasmiylashtirish va uzukni egasiga topshirish uchun kerak. Shifrlab saqlanadi, faqat do‘kon administratori ochadi, har bir ochish qayd etiladi. Uni kabinetdagi «Ma’lumotlarim» bo‘limida istalgan payt o‘chirasiz.

## Brauzerda saqlanadigan ma’lumot
Savat, sevimlilar va oxirgi ko‘rilgan uzuklar qurilmangizda turadi. Kabinetga kirish uchun bitta xavfsiz cookie ishlatiladi.

## Huquqingiz
Ma’lumotingizni ko‘rish, tuzatish yoki o‘chirishni so‘rash uchun aloqa sahifasidagi raqamga murojaat qiling.`,
    ru: `## Какие данные мы получаем
- Для заказа: имя, телефон, адрес доставки
- Для кабинета: имя и телефон из аккаунта Telegram или имя и email из аккаунта Google
- С вашего согласия: паспортные данные (ФИО, дата рождения, серия и номер, ПИНФЛ, дата выдачи)
- Параметры колец, сохранённых в конструкторе

## Зачем
Только чтобы выполнить заказ, связаться с вами и сообщить о его статусе. Мы не передаём данные третьим лицам для рекламы.

## Кому передаём
Курьеру — адрес и телефон. Платёжной системе — номер и сумму заказа. SMS-сервису — номер для кода подтверждения. При входе через Telegram код приходит от бота в Telegram.

## Паспортные данные
Нужны, чтобы оформить заказ и передать кольцо владельцу. Хранятся в зашифрованном виде, открыть их может только администратор магазина, каждый просмотр фиксируется. Удалить их можно в любой момент в разделе «Мои данные».

## Что хранится в браузере
Корзина, избранное и недавно просмотренные кольца остаются на вашем устройстве. Для входа в кабинет используется один защищённый cookie.

## Ваши права
Чтобы посмотреть, исправить или удалить свои данные, обратитесь по номеру на странице контактов.`,
    en: `## What we collect
- For orders: name, phone number, delivery address
- For your account: the name and phone number from your Telegram account, or the name and email from your Google account
- With your consent: passport details (full name, date of birth, series and number, PINFL, issue date)
- Parameters of rings saved in the designer

## Why
Only to fulfil the order, contact you and tell you its status. We do not pass data to third parties for advertising.

## Who receives it
The courier: address and phone. The payment provider: order number and amount. The SMS service: the number that receives the code. If you sign in with Telegram, the code comes from our Telegram bot.

## Passport details
We need them to complete an order and hand the ring to its owner. They are stored encrypted, only the store administrator can open them, and every view is logged. You can delete them at any time under “My details”.

## What your browser stores
The cart, wishlist and recently viewed rings stay on your device. Signing in uses one secure cookie.

## Your rights
To see, correct or delete your data, call the number on the contact page.`,
  },
};
