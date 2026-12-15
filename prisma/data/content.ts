type T3 = [uz: string, ru: string, en: string];

export const metals: { code: string; name: T3; hex: string; hexAccent?: string }[] = [
  { code: 'YELLOW', name: ['Sariq oltin', 'Жёлтое золото', 'Yellow gold'], hex: '#D9B36A' },
  { code: 'WHITE', name: ['Oq oltin', 'Белое золото', 'White gold'], hex: '#DAD9D5' },
  { code: 'ROSE', name: ['Pushti oltin', 'Розовое золото', 'Rose gold'], hex: '#DDA58C' },
  { code: 'WHITE-YELLOW', name: ['Oq va sariq oltin', 'Белое и жёлтое золото', 'White and yellow gold'], hex: '#DAD9D5', hexAccent: '#D9B36A' },
  { code: 'YELLOW-WHITE', name: ['Sariq va oq oltin', 'Жёлтое и белое золото', 'Yellow and white gold'], hex: '#D9B36A', hexAccent: '#DAD9D5' },
  { code: 'WHITE-ROSE', name: ['Oq va pushti oltin', 'Белое и розовое золото', 'White and rose gold'], hex: '#DAD9D5', hexAccent: '#DDA58C' },
];

export const purities = [
  { value: 585, pricePerGram: 980_000, densityMilli: 1000 },
  { value: 750, pricePerGram: 1_260_000, densityMilli: 1140 },
];

/** 140–240: uzuk diametri (va bilaguzuk uzunligi), 400–600: zanjir uzunligi. Qiymat × 10. */
export const sizes = [...Array.from({ length: 21 }, (_, i) => 140 + i * 5), 400, 450, 500, 550, 600];

/** prices: [karat × 1000, so'm] */
export const gemstones: { code: string; name: T3; hex: string; prices: [number, number][] }[] = [
  {
    code: 'DIAMOND', name: ['Brilliant', 'Бриллиант', 'Diamond'], hex: '#EEF1F3',
    prices: [[100, 1_800_000], [250, 5_500_000], [500, 16_000_000], [1000, 52_000_000], [1500, 98_000_000], [2000, 165_000_000]],
  },
  {
    code: 'EMERALD', name: ['Zumrad', 'Изумруд', 'Emerald'], hex: '#1F7A4D',
    prices: [[100, 1_200_000], [250, 3_600_000], [500, 8_400_000], [1000, 21_000_000], [1500, 37_000_000], [2000, 58_000_000]],
  },
  {
    code: 'SAPPHIRE', name: ['Safir', 'Сапфир', 'Sapphire'], hex: '#2447A8',
    prices: [[100, 900_000], [250, 2_700_000], [500, 6_500_000], [1000, 16_000_000], [1500, 28_000_000], [2000, 44_000_000]],
  },
  {
    code: 'RUBY', name: ['Yoqut', 'Рубин', 'Ruby'], hex: '#B01E3C',
    prices: [[100, 1_000_000], [250, 3_100_000], [500, 7_600_000], [1000, 19_500_000], [1500, 34_000_000], [2000, 53_000_000]],
  },
  {
    code: 'ZIRCONIA', name: ['Fianit', 'Фианит', 'Cubic zirconia'], hex: '#F4F4F2',
    prices: [[100, 60_000], [250, 90_000], [500, 130_000], [1000, 190_000], [1500, 240_000], [2000, 300_000]],
  },
];

const photo = (name: string) => `/media/editorial/${name}.webp`;

export const categories: {
  slug: string; name: T3; description?: T3; image?: string; href?: string; showInNav?: boolean; showOnHome?: boolean; active?: boolean;
}[] = [
  { slug: 'ayollar', name: ['Ayollar uzuklari', 'Женские кольца', 'Women’s rings'], description: ['Nafis halqalardan markaziy toshli uzuklargacha.', 'От тонких колец до моделей с крупным камнем.', 'From fine bands to rings with a centre stone.'], image: photo('ayollar') },
  { slug: 'erkaklar', name: ['Erkaklar uzuklari', 'Мужские кольца', 'Men’s rings'], description: ['Keng halqalar, o‘yma naqsh va vazmin shakllar.', 'Широкие кольца, гравированный орнамент, сдержанные формы.', 'Wide bands, carved ornament and restrained forms.'], image: photo('erkaklar') },
  { slug: 'nikoh', name: ['Nikoh uzuklari', 'Обручальные кольца', 'Wedding rings'], description: ['Har kuni taqiladigan, qulay va bejirim halqalar.', 'Удобные и лаконичные кольца на каждый день.', 'Comfortable, understated bands for every day.'], image: photo('nikoh'), showInNav: true },
  { slug: 'unashtiruv', name: ['Unashtiruv uzuklari', 'Помолвочные кольца', 'Engagement rings'], description: ['Bitta tosh, bitta savol.', 'Один камень и один вопрос.', 'One stone, one question.'], image: photo('unashtiruv'), showInNav: true },
  { slug: 'brilliant', name: ['Brilliant uzuklar', 'Кольца с бриллиантами', 'Diamond rings'], description: ['0,10 dan 2,00 karatgacha brilliantli uzuklar.', 'Кольца с бриллиантами от 0,10 до 2,00 карата.', 'Diamond rings from 0.10 to 2.00 carats.'], image: photo('brilliant'), showInNav: true },
  { slug: 'juftlik', name: ['Juftlik uzuklari', 'Парные кольца', 'Couple rings'], description: ['Ikki uzuk, bitta dizayn. Narx to‘plam uchun.', 'Два кольца в одном дизайне. Цена за комплект.', 'Two rings, one design. Priced as a set.'], image: photo('juftlik') },
  { slug: 'maxsus', name: ['Maxsus buyurtmalar', 'Индивидуальный заказ', 'Made to order'], image: photo('maxsus'), href: '/custom-ring' },
  { slug: 'ziraklar', name: ['Ziraklar', 'Серьги', 'Earrings'], active: false, showOnHome: false },
  { slug: 'bilaguzuklar', name: ['Bilaguzuklar', 'Браслеты', 'Bracelets'], description: ['Zanjir, tennis va yaxlit oltin bilaguzuklar.', 'Цепочки, теннисные и жёсткие браслеты из золота.', 'Chain, tennis and solid gold bracelets.'], image: photo('bilaguzuklar'), showInNav: true },
  { slug: 'zanjirlar', name: ['Zanjirlar', 'Цепи', 'Chains'], active: false, showOnHome: false },
  { slug: 'zanjir-kulon', name: ['Zanjir va kulonlar', 'Цепи и подвески', 'Necklaces'], description: ['Bo‘yinga taqiladigan kulon, medalyon va zanjirlar.', 'Подвески, медальоны и цепи на шею.', 'Pendants, medallions and chains.'], image: photo('zanjir-kulon'), showInNav: true },
];

export const collections: { slug: string; name: string; tagline: T3; text: T3 }[] = [
  { slug: 'aurelia', name: 'Aurelia', tagline: ['Oltinning sof shakli', 'Золото в чистой форме', 'Gold in its purest form'], text: ['Ortiqcha bezaksiz klassik chiziqlar: e’tibor oltinning rangi va toshning nurida.', 'Классические линии без лишнего декора: внимание на цвете золота и свете камня.', 'Classic lines without extra ornament, leaving the colour of gold and the light of the stone.'] },
  { slug: 'riviera', name: 'Riviera', tagline: ['Uzilmas nur', 'Непрерывная линия света', 'An unbroken line of light'], text: ['Toshlar aylana bo‘ylab terilgan halqalar. Yakka yoki boshqa uzuk bilan birga taqiladi.', 'Кольца с камнями по окружности. Носите отдельно или вместе с другим кольцом.', 'Bands set with stones around the circle. Worn alone or stacked.'] },
  { slug: 'imperial', name: 'Imperial', tagline: ['Vazmin va keng', 'Сдержанная сила', 'Quiet strength'], text: ['Erkaklar uchun keng halqalar, gardishli toshlar va girih naqshi.', 'Широкие мужские кольца, камни в глухой закрепке и орнамент гирих.', 'Wide men’s bands, bezel-set stones and the girih pattern.'] },
  { slug: 'amore', name: 'Amore', tagline: ['Ikki kishi uchun', 'Для двоих', 'For two'], text: ['Yurak shaklidagi toshlar, pushti oltin va juftlik to‘plamlari.', 'Камни в форме сердца, розовое золото и парные комплекты.', 'Heart-cut stones, rose gold and matching sets.'] },
  { slug: 'eternity', name: 'Eternity', tagline: ['Nikoh uchun halqalar', 'Кольца для свадьбы', 'Bands for the wedding'], text: ['Ikki rangli oltin, donador hoshiya va islimiy o‘yma bilan nikoh uzuklari.', 'Обручальные кольца из двухцветного золота, с кантом милгрейн и резьбой ислими.', 'Wedding bands in two-tone gold with milgrain edges and islimi carving.'] },
  { slug: 'celeste', name: 'Celeste', tagline: ['Osmon rangidagi toshlar', 'Камни цвета неба', 'Stones the colour of sky'], text: ['Safir, tomchi va kushon shaklidagi toshlar atrofida mayda brilliantlar.', 'Сапфиры, капли и кушоны в окружении мелких бриллиантов.', 'Sapphires, pears and cushions surrounded by small diamonds.'] },
  { slug: 'majestic', name: 'Majestic', tagline: ['Rangli toshlar', 'Цветные камни', 'Coloured stones'], text: ['Zumrad, yoqut va safir. Rangi va kesimi bilan ajralib turadigan uzuklar.', 'Изумруд, рубин и сапфир. Кольца, которые узнают по цвету и огранке.', 'Emerald, ruby and sapphire. Rings known by their colour and cut.'] },
  { slug: 'lumiere', name: 'Lumière', tagline: ['Har kungi yorug‘lik', 'Свет на каждый день', 'Light for every day'], text: ['Yengil vazn, past o‘rnatilgan tosh va har kungi taqish uchun qulay shakl.', 'Лёгкий вес, низкая посадка камня и форма, удобная на каждый день.', 'Light weight, low-set stones and a shape made for daily wear.'] },
];

const CUTS = ['ROUND', 'OVAL', 'PRINCESS', 'EMERALD', 'HEART', 'PEAR', 'CUSHION'];
const GEMS = ['DIAMOND', 'EMERALD', 'SAPPHIRE', 'RUBY', 'ZIRCONIA'];

export const ringModels = [
  { slug: 'classic', name: ['Classic', 'Classic', 'Classic'], description: ['Silliq halqa, toshsiz', 'Гладкое кольцо без камня', 'A smooth band, no stone'], shape: 'PLAIN', baseWeightMg: 2300, widthStepMg: 1050, minWidthUm: 2000, maxWidthUm: 6000, laborPrice: 600_000, designPrice: 200_000, stoneShapes: [], gemstones: [] },
  { slug: 'solitaire', name: ['Solitaire', 'Solitaire', 'Solitaire'], description: ['Changaklarda bitta tosh', 'Один камень в крапанах', 'A single stone in prongs'], shape: 'SOLITAIRE', baseWeightMg: 2600, widthStepMg: 900, minWidthUm: 2000, maxWidthUm: 3500, laborPrice: 1_400_000, designPrice: 400_000, stoneShapes: CUTS, gemstones: GEMS, minMilliCt: 100, maxMilliCt: 2000 },
  { slug: 'halo', name: ['Halo', 'Halo', 'Halo'], description: ['Tosh atrofida mayda brilliantlar', 'Мелкие бриллианты вокруг камня', 'Small diamonds around the stone'], shape: 'HALO', baseWeightMg: 2900, widthStepMg: 900, minWidthUm: 2000, maxWidthUm: 3000, laborPrice: 3_800_000, designPrice: 600_000, stoneShapes: CUTS, gemstones: GEMS, minMilliCt: 250, maxMilliCt: 2000 },
  { slug: 'vintage', name: ['Vintage', 'Vintage', 'Vintage'], description: ['Islimiy o‘yma va donador hoshiya', 'Резьба ислими и кант милгрейн', 'Islimi carving and milgrain edge'], shape: 'SOLITAIRE', pattern: 'islimi', milgrain: true, baseWeightMg: 2700, widthStepMg: 950, minWidthUm: 3000, maxWidthUm: 4000, laborPrice: 2_400_000, designPrice: 700_000, stoneShapes: ['ROUND', 'OVAL', 'CUSHION', 'EMERALD'], gemstones: GEMS, minMilliCt: 250, maxMilliCt: 1500 },
  { slug: 'minimal', name: ['Minimal', 'Minimal', 'Minimal'], description: ['Gardishli tosh, past o‘rnatilgan', 'Камень в глухой закрепке, низкая посадка', 'A low bezel-set stone'], shape: 'BEZEL', baseWeightMg: 2500, widthStepMg: 950, minWidthUm: 2000, maxWidthUm: 4000, laborPrice: 1_300_000, designPrice: 400_000, stoneShapes: ['ROUND', 'OVAL', 'PRINCESS', 'EMERALD', 'CUSHION'], gemstones: GEMS, minMilliCt: 100, maxMilliCt: 1000 },
  { slug: 'wedding', name: ['Wedding', 'Wedding', 'Wedding'], description: ['Donador hoshiyali nikoh halqasi', 'Обручальное кольцо с кантом', 'A wedding band with a beaded edge'], shape: 'PLAIN', milgrain: true, baseWeightMg: 2400, widthStepMg: 1080, minWidthUm: 3000, maxWidthUm: 6000, laborPrice: 900_000, designPrice: 300_000, stoneShapes: [], gemstones: [] },
  { slug: 'luxury', name: ['Luxury', 'Luxury', 'Luxury'], description: ['Uch tosh va brilliant yo‘lakcha', 'Три камня и бриллиантовая дорожка', 'Three stones and a diamond line'], shape: 'HALO', pave: true, sideStones: true, baseWeightMg: 3300, widthStepMg: 950, minWidthUm: 2000, maxWidthUm: 3000, laborPrice: 9_200_000, designPrice: 1_200_000, stoneShapes: ['ROUND', 'OVAL', 'PRINCESS', 'EMERALD', 'CUSHION'], gemstones: ['DIAMOND', 'EMERALD', 'SAPPHIRE', 'RUBY'], minMilliCt: 500, maxMilliCt: 2000 },
];

export const banners: { title: T3; subtitle: T3; button: T3; href: string; image: string; imageMobile: string; tone: string }[] = [
  { title: ['Abadiy tuyg‘ular ramzi', 'Символ вечных чувств', 'A symbol of lasting love'], subtitle: ['Har bir lahzani qimmatbaho xotiraga aylantiring.', 'Превратите каждое мгновение в драгоценное воспоминание.', 'Turn every moment into a precious memory.'], button: ['Kolleksiyani ko‘rish', 'Смотреть коллекцию', 'View the collection'], href: '/collections', image: photo('hero-1'), imageMobile: photo('hero-1-m'), tone: 'DARK' },
  { title: ['Mukammallik har bir detalda', 'Совершенство в каждой детали', 'Perfection in every detail'], subtitle: ['750 probali oltin uzuklar kolleksiyasi.', 'Коллекция колец из золота 750 пробы.', 'A collection of rings in 750 gold.'], button: ['Uzuklarni ko‘rish', 'Смотреть кольца', 'View the rings'], href: '/catalog?purity=750', image: photo('hero-2'), imageMobile: photo('hero-2-m'), tone: 'DARK' },
  { title: ['Siz yaratgan go‘zallik', 'Красота, созданная вами', 'Beauty you create'], subtitle: ['O‘z didingizga mos uzukni yarating.', 'Создайте кольцо по своему вкусу.', 'Design a ring that is entirely yours.'], button: ['Uzuk yaratish', 'Создать кольцо', 'Design a ring'], href: '/custom-ring', image: photo('hero-3'), imageMobile: photo('hero-3-m'), tone: 'DARK' },
];

export const promotions: { text: T3; href: string | null }[] = [
  { text: ['5 000 000 so‘mdan yuqori buyurtmalarni bepul yetkazamiz', 'Бесплатная доставка при заказе от 5 000 000 сум', 'Free delivery on orders over 5,000,000 UZS'], href: '/delivery' },
  { text: ['O‘z uzugingizni 3D konstruktorda yarating', 'Создайте своё кольцо в 3D-конструкторе', 'Design your own ring in 3D'], href: '/custom-ring' },
];

/** Namuna manzillar: ishga tushirishdan oldin admin paneldan haqiqiysiga almashtiriladi. */
export const stores: { name: T3; address: T3; landmark: T3; hours: T3; phone: string }[] = [
  { name: ['Toshkent, Markaz (namuna)', 'Ташкент, Центр (пример)', 'Tashkent, Centre (sample)'], address: ['Toshkent shahri, manzil admin paneldan kiritiladi', 'г. Ташкент, адрес указывается в админ-панели', 'Tashkent, address is set in the admin panel'], landmark: ['Mo‘ljal admin paneldan kiritiladi', 'Ориентир указывается в админ-панели', 'Landmark is set in the admin panel'], hours: ['Har kuni 10:00–20:00', 'Ежедневно 10:00–20:00', 'Daily 10:00–20:00'], phone: '+998710000000' },
  { name: ['Samarqand (namuna)', 'Самарканд (пример)', 'Samarkand (sample)'], address: ['Samarqand shahri, manzil admin paneldan kiritiladi', 'г. Самарканд, адрес указывается в админ-панели', 'Samarkand, address is set in the admin panel'], landmark: ['Mo‘ljal admin paneldan kiritiladi', 'Ориентир указывается в админ-панели', 'Landmark is set in the admin panel'], hours: ['Har kuni 10:00–19:00', 'Ежедневно 10:00–19:00', 'Daily 10:00–19:00'], phone: '+998660000000' },
];

export const coupons = [
  { code: 'ROYAL5', type: 'PERCENT' as const, value: 5, minSubtotal: 3_000_000, maxDiscount: 2_000_000 },
];
