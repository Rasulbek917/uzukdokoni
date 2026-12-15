import type { GemCode, MetalCode, RingLook, StoneShape } from '../../src/lib/ring-look';
import type { JewelLook } from '../../src/three/jewel-model';
import { jewels } from './jewels';
import { moreRings } from './more-rings';

/** Namuna katalog: uzuk shakli (surat, 360° va GLB shundan yasaladi) va do'kon ma'lumotlari bitta joyda. */
export interface SeedProduct {
  slug: string;
  sku: string;
  name: [uz: string, ru: string, en: string];
  collection: string;
  gender: 'WOMEN' | 'MEN' | 'UNISEX' | 'COUPLE';
  categories: string[];
  /** Uzuk shakli; bilaguzuk va marjonda o'rniga `jewel` */
  look?: Omit<RingLook, 'metal' | 'size' | 'accent'> & { size?: number };
  jewel?: JewelLook;
  /** Bilaguzuk va marjondagi asosiy tosh. `small` — vazni mayda toshlardan yig'ilgan */
  gem?: { type: GemCode; shape: StoneShape; carat: number; small?: boolean };
  /** O'lcham × 10: uzukda diametr (mm), bilaguzuk va marjonda uzunlik (sm) */
  sizes?: number[];
  metals: { metal: MetalCode; accent?: MetalCode }[];
  purities: (585 | 750)[];
  /** 585 probali sariq oltindagi vazn, gramm */
  weight: number;
  labor: number;
  discount?: number;
  isNew?: boolean;
  bestseller?: boolean;
  featured?: boolean;
  frames?: boolean;
  glb?: boolean;
  text: [uz: string, ru: string, en: string];
}

const Y = { metal: 'YELLOW' } as const;
const W = { metal: 'WHITE' } as const;
const R = { metal: 'ROSE' } as const;

const rings: SeedProduct[] = [
  {
    slug: 'aurelia-solitaire', sku: 'RL-AU101', name: ['Aurelia Solitaire', 'Aurelia Солитер', 'Aurelia Solitaire'],
    collection: 'aurelia', gender: 'WOMEN', categories: ['unashtiruv', 'brilliant', 'ayollar'],
    look: { shape: 'SOLITAIRE', width: 2.2, stone: { type: 'DIAMOND', shape: 'ROUND', carat: 0.5 } },
    metals: [Y, W, R], purities: [585, 750], weight: 2.9, labor: 1400000, bestseller: true, featured: true, frames: true, glb: true,
    text: [
      'Olti changakli klassik solitaire. Dumaloq brilliant baland o‘rnatilgan, shuning uchun yorug‘lik toshga har tomondan tushadi.',
      'Классический солитер с шестью крапанами. Круглый бриллиант посажен высоко, поэтому свет проходит через камень со всех сторон.',
      'A classic six-prong solitaire. The round diamond sits high so light reaches the stone from every side.',
    ],
  },
  {
    slug: 'aurelia-oval', sku: 'RL-AU102', name: ['Aurelia Oval', 'Aurelia Овал', 'Aurelia Oval'],
    collection: 'aurelia', gender: 'WOMEN', categories: ['unashtiruv', 'brilliant', 'ayollar'],
    look: { shape: 'SOLITAIRE', width: 2, pave: true, stone: { type: 'DIAMOND', shape: 'OVAL', carat: 0.75 } },
    metals: [Y, R], purities: [585, 750], weight: 2.7, labor: 1900000, isNew: true, featured: true,
    text: [
      'Oval brilliant barmoqni uzunroq ko‘rsatadi, yelkalardagi mayda toshlar esa nigohni markazga olib boradi.',
      'Овальный бриллиант зрительно удлиняет палец, а дорожка мелких камней на шинке ведёт взгляд к центру.',
      'The oval diamond elongates the finger, while a line of small stones leads the eye to the centre.',
    ],
  },
  {
    slug: 'aurelia-klassik', sku: 'RL-AU103', name: ['Aurelia Klassik', 'Aurelia Классик', 'Aurelia Classic'],
    collection: 'aurelia', gender: 'UNISEX', categories: ['nikoh', 'ayollar', 'erkaklar'],
    look: { shape: 'PLAIN', width: 4, stone: null },
    metals: [Y, W, R], purities: [585, 750], weight: 4.1, labor: 600000, bestseller: true, frames: true,
    text: [
      'Silliq, ichki tomoni yumaloqlangan nikoh uzugi. Har kuni taqish uchun qulay va qo‘shimcha bezaksiz.',
      'Гладкое обручальное кольцо с комфортной посадкой. Удобно носить каждый день, ничего лишнего.',
      'A smooth comfort-fit wedding band. Easy to wear every day, with nothing extra.',
    ],
  },
  {
    slug: 'riviera-eternity', sku: 'RL-RV201', name: ['Riviera Eternity', 'Riviera Дорожка', 'Riviera Eternity'],
    collection: 'riviera', gender: 'WOMEN', categories: ['brilliant', 'nikoh', 'ayollar'],
    look: { shape: 'ETERNITY', width: 2.6, stone: { type: 'DIAMOND', shape: 'ROUND', carat: 1.5 } },
    metals: [W, Y], purities: [585, 750], weight: 2.8, labor: 2600000, bestseller: true, frames: true,
    text: [
      'Butun aylana bo‘ylab bir xil o‘lchamdagi brilliantlar terilgan. Uzuk qanday burilmasin, nur uzilmaydi.',
      'Одинаковые бриллианты закреплены по всей окружности: как бы ни повернулось кольцо, линия света не прерывается.',
      'Matched diamonds are set around the full circle, so the line of light never breaks.',
    ],
  },
  {
    slug: 'riviera-princess', sku: 'RL-RV202', name: ['Riviera Princess', 'Riviera Принцесса', 'Riviera Princess'],
    collection: 'riviera', gender: 'WOMEN', categories: ['brilliant', 'ayollar'],
    look: { shape: 'ETERNITY', width: 2.8, stone: { type: 'DIAMOND', shape: 'PRINCESS', carat: 2 } },
    metals: [W], purities: [750], weight: 3.4, labor: 3200000, featured: true,
    text: [
      'Kvadrat kesimli toshlar orasi deyarli ko‘rinmaydi va yaxlit yorqin tasma hosil qiladi.',
      'Камни квадратной огранки стоят почти без зазоров и образуют единую сверкающую ленту.',
      'Square-cut stones sit almost without gaps and read as one bright ribbon.',
    ],
  },
  {
    slug: 'riviera-sapfir', sku: 'RL-RV203', name: ['Riviera Safir', 'Riviera Сапфир', 'Riviera Sapphire'],
    collection: 'riviera', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'ETERNITY', width: 2.6, stone: { type: 'SAPPHIRE', shape: 'ROUND', carat: 1.5 } },
    metals: [W], purities: [585], weight: 2.8, labor: 2100000, discount: 12,
    text: [
      'Chuqur ko‘k safirlar oq oltin hoshiya orasida. Yakka yoki nikoh uzugi bilan birga taqiladi.',
      'Глубокие синие сапфиры между бортиками из белого золота. Носится отдельно или вместе с обручальным.',
      'Deep blue sapphires between white gold rails. Wear it alone or next to a wedding band.',
    ],
  },
  {
    slug: 'riviera-nafis', sku: 'RL-RV204', name: ['Riviera Nafis', 'Riviera Нафис', 'Riviera Nafis'],
    collection: 'riviera', gender: 'WOMEN', categories: ['nikoh', 'ayollar'],
    look: { shape: 'PLAIN', width: 2.6, pave: true, stone: null },
    metals: [Y, W, R], purities: [585], weight: 2.4, labor: 1300000, isNew: true, bestseller: true,
    text: [
      'Ingichka halqaning ustki qismida o‘n bitta mayda brilliant. Nikoh uzugi sifatida ham, kundalik uzuk sifatida ham mos.',
      'Одиннадцать мелких бриллиантов на верхней части тонкой шинки. Подойдёт и как обручальное, и на каждый день.',
      'Eleven small diamonds across the top of a slim band. Works as a wedding ring or an everyday piece.',
    ],
  },
  {
    slug: 'imperial-girih', sku: 'RL-IM301', name: ['Imperial Girih', 'Imperial Гирих', 'Imperial Girih'],
    collection: 'imperial', gender: 'MEN', categories: ['erkaklar', 'nikoh'],
    look: { shape: 'PLAIN', width: 6.4, pattern: 'girih', stone: null, size: 20 },
    metals: [Y, W], purities: [585, 750], weight: 8.2, labor: 1900000, featured: true, frames: true, glb: true,
    text: [
      'Samarqand me’morligidagi girih naqshi halqa aylanasi bo‘ylab bo‘rttirib ishlangan.',
      'Рельефный орнамент гирих, знакомый по архитектуре Самарканда, идёт по всей окружности кольца.',
      'A raised girih pattern, known from the architecture of Samarkand, runs around the whole band.',
    ],
  },
  {
    slug: 'imperial-safir', sku: 'RL-IM302', name: ['Imperial Safir', 'Imperial Сапфир', 'Imperial Sapphire'],
    collection: 'imperial', gender: 'MEN', categories: ['erkaklar'],
    look: { shape: 'BEZEL', width: 5, stone: { type: 'SAPPHIRE', shape: 'EMERALD', carat: 1.5 }, size: 20 },
    metals: [W, Y], purities: [585], weight: 9.4, labor: 2300000, isNew: true, frames: true,
    text: [
      'Zinali kesimdagi safir yaxlit gardishga o‘rnatilgan. Tosh kiyimga ilinmaydi, shakli esa og‘ir va aniq.',
      'Сапфир ступенчатой огранки в глухой закрепке: камень не цепляется за одежду, а силуэт остаётся строгим.',
      'A step-cut sapphire in a full bezel. The stone never catches on clothing and the outline stays strong.',
    ],
  },
  {
    slug: 'imperial-yoqut', sku: 'RL-IM303', name: ['Imperial Yoqut', 'Imperial Рубин', 'Imperial Ruby'],
    collection: 'imperial', gender: 'MEN', categories: ['erkaklar'],
    look: { shape: 'BEZEL', width: 5.4, pattern: 'islimi', stone: { type: 'RUBY', shape: 'OVAL', carat: 1.5 }, size: 20 },
    metals: [Y], purities: [585, 750], weight: 9.8, labor: 2500000,
    text: [
      'Oval yoqut va halqa yon tomonlaridagi islimiy naqsh. Sharq zargarligiga murojaat qilgan erkaklar uzugi.',
      'Овальный рубин и растительный орнамент ислими на шинке. Мужское кольцо с отсылкой к восточной ювелирной школе.',
      'An oval ruby with islimi ornament along the band. A men’s ring that looks to Eastern goldsmithing.',
    ],
  },
  {
    slug: 'imperial-temir', sku: 'RL-IM304', name: ['Imperial Temir', 'Imperial Темир', 'Imperial Temir'],
    collection: 'imperial', gender: 'MEN', categories: ['erkaklar', 'nikoh'],
    look: { shape: 'PLAIN', width: 5.6, pattern: 'hammered', stone: null, size: 20 },
    metals: [W, Y, R], purities: [585], weight: 7.4, labor: 1200000, bestseller: true, discount: 10,
    text: [
      'Sirtida bolg‘a izlari qoldirilgan halqa. Har bir yuzacha yorug‘likni boshqacha qaytaradi.',
      'Кольцо с фактурой ручной ковки. Каждая грань отражает свет по-своему.',
      'A band with a hammered surface. Every facet catches the light differently.',
    ],
  },
  {
    slug: 'amore-yurak', sku: 'RL-AM401', name: ['Amore Yurak', 'Amore Сердце', 'Amore Heart'],
    collection: 'amore', gender: 'WOMEN', categories: ['unashtiruv', 'ayollar'],
    look: { shape: 'SOLITAIRE', width: 2.1, stone: { type: 'RUBY', shape: 'HEART', carat: 1 } },
    metals: [R, W], purities: [585], weight: 2.6, labor: 1600000, isNew: true, featured: true, frames: true,
    text: [
      'Yurak shaklida kesilgan yoqut besh changak bilan ushlab turiladi, uchi alohida himoyalangan.',
      'Рубин огранки «сердце» удерживают пять крапанов, остриё камня защищено отдельно.',
      'A heart-cut ruby held by five prongs, with separate protection for the point.',
    ],
  },
  {
    slug: 'amore-nur', sku: 'RL-AM402', name: ['Amore Nur', 'Amore Нур', 'Amore Halo Heart'],
    collection: 'amore', gender: 'WOMEN', categories: ['unashtiruv', 'brilliant', 'ayollar'],
    look: { shape: 'HALO', width: 2.1, stone: { type: 'DIAMOND', shape: 'HEART', carat: 0.75 } },
    metals: [W, R], purities: [585, 750], weight: 3.1, labor: 2400000,
    text: [
      'Yurak kesimli brilliant atrofida kontur bo‘ylab mayda toshlar terilgan.',
      'Бриллиант в форме сердца окружён мелкими камнями, повторяющими его контур.',
      'A heart-cut diamond framed by small stones that follow its outline.',
    ],
  },
  {
    slug: 'amore-juftlik', sku: 'RL-AM403', name: ['Amore Juftlik', 'Amore Пара', 'Amore Couple'],
    collection: 'amore', gender: 'COUPLE', categories: ['juftlik', 'nikoh'],
    look: { shape: 'PLAIN', width: 3.2, pave: true, stone: null, pair: { width: 5.2, size: 20, pave: false } },
    metals: [Y, R, W], purities: [585], weight: 9.1, labor: 1900000, bestseller: true, featured: true,
    text: [
      'Ikki uzuk bir shaklda: ayollar uzugida mayda brilliantlar, erkaklarnikida silliq sirt. Narx juftlik uchun.',
      'Два кольца одной формы: женское с мелкими бриллиантами, мужское гладкое. Цена указана за пару.',
      'Two rings with one profile: small diamonds on hers, a smooth surface on his. Priced as a pair.',
    ],
  },
  {
    slug: 'eternity-duet', sku: 'RL-ET501', name: ['Eternity Duet', 'Eternity Дуэт', 'Eternity Duet'],
    collection: 'eternity', gender: 'COUPLE', categories: ['juftlik', 'nikoh'],
    look: { shape: 'PLAIN', width: 3.8, stone: null, pair: { width: 5.6, size: 20 } },
    metals: [{ metal: 'WHITE', accent: 'YELLOW' }, { metal: 'YELLOW', accent: 'WHITE' }], purities: [585], weight: 10.4, labor: 2200000, isNew: true, frames: true,
    text: [
      'Ikki rangli oltindan juft uzuklar: markazi bir rangda, hoshiyalari boshqa rangda.',
      'Парные кольца из золота двух цветов: центр одного оттенка, края другого.',
      'A pair in two colours of gold, with the centre in one shade and the edges in another.',
    ],
  },
  {
    slug: 'eternity-milgrain', sku: 'RL-ET502', name: ['Eternity Milgrain', 'Eternity Милгрейн', 'Eternity Milgrain'],
    collection: 'eternity', gender: 'UNISEX', categories: ['nikoh', 'ayollar'],
    look: { shape: 'PLAIN', width: 4, milgrain: true, stone: null },
    metals: [Y, W, R], purities: [585, 750], weight: 4, labor: 900000,
    text: [
      'Ikki chetida donador hoshiya. Qadimiy uslub, lekin ortiqcha bezaksiz.',
      'По краям идёт тонкая зернь. Старинный приём без лишнего декора.',
      'Fine beading along both edges. A vintage technique with a restrained result.',
    ],
  },
  {
    slug: 'eternity-islimi', sku: 'RL-ET503', name: ['Eternity Islimiy', 'Eternity Ислими', 'Eternity Islimi'],
    collection: 'eternity', gender: 'UNISEX', categories: ['nikoh', 'ayollar', 'erkaklar'],
    look: { shape: 'PLAIN', width: 5.2, pattern: 'islimi', stone: null, size: 18 },
    metals: [Y, R], purities: [585], weight: 5.6, labor: 1500000, discount: 15,
    text: [
      'Novda, barg va gullardan iborat islimiy naqsh butun halqani uzluksiz aylanib chiqadi.',
      'Орнамент ислими из побегов, листьев и цветов непрерывно проходит по всему кольцу.',
      'An islimi ornament of vines, leaves and flowers runs unbroken around the ring.',
    ],
  },
  {
    slug: 'eternity-ikki-rang', sku: 'RL-ET504', name: ['Eternity Ikki rang', 'Eternity Два цвета', 'Eternity Two-Tone'],
    collection: 'eternity', gender: 'MEN', categories: ['nikoh', 'erkaklar'],
    look: { shape: 'PLAIN', width: 5.4, stone: null, size: 19.5 },
    metals: [{ metal: 'WHITE', accent: 'ROSE' }, { metal: 'WHITE', accent: 'YELLOW' }], purities: [585], weight: 6.3, labor: 1300000, bestseller: true,
    text: [
      'Oq oltin markaz va rangli hoshiyalar orasida ingichka ariqcha bor. Ikki metall chegarasi aniq ko‘rinadi.',
      'Между центром из белого золота и цветными краями проходит тонкая канавка, граница металлов читается чётко.',
      'A fine groove separates the white gold centre from the coloured edges, keeping the line between metals crisp.',
    ],
  },
  {
    slug: 'celeste-safir', sku: 'RL-CE601', name: ['Celeste Safir', 'Celeste Сапфир', 'Celeste Sapphire'],
    collection: 'celeste', gender: 'WOMEN', categories: ['unashtiruv', 'ayollar'],
    look: { shape: 'HALO', width: 2.1, stone: { type: 'SAPPHIRE', shape: 'OVAL', carat: 1.5 } },
    metals: [W], purities: [585, 750], weight: 3.6, labor: 2600000, bestseller: true, featured: true, frames: true, glb: true,
    text: [
      'Oval safir va uning atrofida brilliantlar halqasi. Tungi osmon rangidagi markaziy tosh.',
      'Овальный сапфир в ореоле бриллиантов. Центральный камень цвета ночного неба.',
      'An oval sapphire inside a halo of diamonds, with a centre stone the colour of the night sky.',
    ],
  },
  {
    slug: 'celeste-tomchi', sku: 'RL-CE602', name: ['Celeste Tomchi', 'Celeste Капля', 'Celeste Pear'],
    collection: 'celeste', gender: 'WOMEN', categories: ['unashtiruv', 'brilliant', 'ayollar'],
    look: { shape: 'SOLITAIRE', width: 2, pave: true, stone: { type: 'DIAMOND', shape: 'PEAR', carat: 1 } },
    metals: [W, Y], purities: [585, 750], weight: 2.8, labor: 2300000, isNew: true,
    text: [
      'Tomchi shaklidagi brilliant va yelkalardagi mayda toshlar. Toshning uchi alohida changak bilan yopilgan.',
      'Бриллиант в форме капли и дорожка камней на шинке. Остриё закрыто отдельным крапаном.',
      'A pear-cut diamond with small stones along the shoulders and a dedicated prong at the tip.',
    ],
  },
  {
    slug: 'celeste-cushion', sku: 'RL-CE603', name: ['Celeste Cushion', 'Celeste Кушон', 'Celeste Cushion'],
    collection: 'celeste', gender: 'WOMEN', categories: ['unashtiruv', 'brilliant', 'ayollar'],
    look: { shape: 'HALO', width: 2.1, pave: true, stone: { type: 'DIAMOND', shape: 'CUSHION', carat: 1 } },
    metals: [W, R], purities: [750], weight: 3.8, labor: 3100000, featured: true,
    text: [
      'Yumshoq burchakli kesim, halo va toshli yelkalar. To‘plamdagi eng nurli uzuk.',
      'Огранка с мягкими углами, ореол и камни на шинке. Самое сияющее кольцо коллекции.',
      'A cushion cut with soft corners, a halo and stone-set shoulders. The brightest ring in the collection.',
    ],
  },
  {
    slug: 'celeste-trio', sku: 'RL-CE604', name: ['Celeste Trio', 'Celeste Трио', 'Celeste Trio'],
    collection: 'celeste', gender: 'WOMEN', categories: ['unashtiruv', 'brilliant', 'ayollar'],
    look: { shape: 'SOLITAIRE', width: 2.2, sides: 'DIAMOND', stone: { type: 'DIAMOND', shape: 'ROUND', carat: 0.75 } },
    metals: [W, Y], purities: [585, 750], weight: 3.3, labor: 2500000,
    text: [
      'Uch brilliant: o‘tgan kun, bugun va kelajak. Markaziy tosh yon toshlardan balandroq turadi.',
      'Три бриллианта: прошлое, настоящее и будущее. Центральный камень поднят над боковыми.',
      'Three diamonds for past, present and future, with the centre stone raised above the others.',
    ],
  },
  {
    slug: 'majestic-zumrad', sku: 'RL-MJ701', name: ['Majestic Zumrad', 'Majestic Изумруд', 'Majestic Emerald'],
    collection: 'majestic', gender: 'WOMEN', categories: ['ayollar', 'unashtiruv'],
    look: { shape: 'HALO', width: 2.4, stone: { type: 'EMERALD', shape: 'EMERALD', carat: 1.5 } },
    metals: [Y, W], purities: [585, 750], weight: 4.2, labor: 3000000, bestseller: true, featured: true, frames: true, glb: true,
    text: [
      'Zinali kesimdagi zumrad toshning tabiiy rangini eng toza ko‘rinishda ochadi. Atrofida brilliantlar.',
      'Ступенчатая огранка раскрывает чистый цвет изумруда. Вокруг камня ореол бриллиантов.',
      'The step cut shows the pure colour of the emerald, framed by a halo of diamonds.',
    ],
  },
  {
    slug: 'majestic-imperator', sku: 'RL-MJ702', name: ['Majestic Baget', 'Majestic Багет', 'Majestic Emerald Cut'],
    collection: 'majestic', gender: 'WOMEN', categories: ['unashtiruv', 'brilliant', 'ayollar'],
    look: { shape: 'SOLITAIRE', width: 2.4, sides: 'DIAMOND', stone: { type: 'DIAMOND', shape: 'EMERALD', carat: 1.5 } },
    metals: [Y, W], purities: [750], weight: 4, labor: 3400000,
    text: [
      'To‘rtburchak zinali brilliant va ikki yon tosh. Yaltirash emas, shaffoflik birinchi o‘rinda.',
      'Прямоугольный бриллиант ступенчатой огранки и два боковых камня. Здесь важна не игра, а прозрачность.',
      'A rectangular step-cut diamond with two side stones, chosen for clarity rather than glitter.',
    ],
  },
  {
    slug: 'majestic-yoqut', sku: 'RL-MJ703', name: ['Majestic Yoqut', 'Majestic Рубин', 'Majestic Ruby'],
    collection: 'majestic', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'HALO', width: 2.3, pave: true, stone: { type: 'RUBY', shape: 'CUSHION', carat: 1.5 } },
    metals: [Y, R], purities: [585, 750], weight: 4.1, labor: 3100000, isNew: true,
    text: [
      'To‘yingan qizil yoqut, brilliant halo va toshli yelkalar. Kechki libos uchun uzuk.',
      'Насыщенный рубин, ореол из бриллиантов и камни на шинке. Кольцо для вечернего выхода.',
      'A saturated ruby with a diamond halo and stone-set shoulders. A ring for the evening.',
    ],
  },
  {
    slug: 'majestic-meros', sku: 'RL-MJ704', name: ['Majestic Meros', 'Majestic Наследие', 'Majestic Heritage'],
    collection: 'majestic', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'BEZEL', width: 3.4, milgrain: true, stone: { type: 'EMERALD', shape: 'OVAL', carat: 1 } },
    metals: [Y], purities: [585], weight: 4.6, labor: 1900000, discount: 18,
    text: [
      'Gardishga olingan oval zumrad va halqa chetidagi donador hoshiya. Oilaviy taqinchoq ruhida.',
      'Овальный изумруд в глухой закрепке и зернь по краям шинки. В духе семейных украшений.',
      'A bezel-set oval emerald with beaded edges, made in the spirit of a family heirloom.',
    ],
  },
  {
    slug: 'majestic-safir-trio', sku: 'RL-MJ705', name: ['Majestic Safir Trio', 'Majestic Сапфир Трио', 'Majestic Sapphire Trio'],
    collection: 'majestic', gender: 'WOMEN', categories: ['ayollar', 'unashtiruv'],
    look: { shape: 'SOLITAIRE', width: 2.3, sides: 'DIAMOND', stone: { type: 'SAPPHIRE', shape: 'OVAL', carat: 1.5 } },
    metals: [W, Y], purities: [585], weight: 3.7, labor: 2500000,
    text: [
      'Oval safir ikki brilliant orasida. Rang va yaltirash muvozanati.',
      'Овальный сапфир между двумя бриллиантами. Баланс цвета и блеска.',
      'An oval sapphire between two diamonds, balancing colour and brilliance.',
    ],
  },
  {
    slug: 'lumiere-princess', sku: 'RL-LU801', name: ['Lumière Princess', 'Lumière Принцесса', 'Lumière Princess'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['unashtiruv', 'brilliant', 'ayollar'],
    look: { shape: 'SOLITAIRE', width: 2.2, stone: { type: 'DIAMOND', shape: 'PRINCESS', carat: 0.5 } },
    metals: [W, Y], purities: [585, 750], weight: 2.8, labor: 1500000, bestseller: true,
    text: [
      'Kvadrat kesimli brilliantning to‘rt burchagi changaklar bilan himoyalangan. Aniq chiziqlarni yoqtirganlar uchun.',
      'Четыре угла квадратного бриллианта защищены крапанами. Для тех, кто любит чёткие линии.',
      'Prongs protect all four corners of the square-cut diamond. For those who prefer clean lines.',
    ],
  },
  {
    slug: 'lumiere-halo', sku: 'RL-LU802', name: ['Lumière Halo', 'Lumière Хало', 'Lumière Halo'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['unashtiruv', 'brilliant', 'ayollar'],
    look: { shape: 'HALO', width: 2, stone: { type: 'DIAMOND', shape: 'ROUND', carat: 0.5 } },
    metals: [W, Y, R], purities: [585, 750], weight: 3, labor: 2200000, featured: true, frames: true,
    text: [
      'Mayda brilliantlar halqasi markaziy toshni kattaroq va yorqinroq ko‘rsatadi.',
      'Ореол мелких бриллиантов делает центральный камень визуально крупнее и ярче.',
      'A halo of small diamonds makes the centre stone look larger and brighter.',
    ],
  },
  {
    slug: 'lumiere-fianit', sku: 'RL-LU803', name: ['Lumière Fianit', 'Lumière Фианит', 'Lumière Zirconia'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'SOLITAIRE', width: 2, stone: { type: 'ZIRCONIA', shape: 'ROUND', carat: 1 } },
    metals: [Y, R, W], purities: [585], weight: 2.3, labor: 700000, discount: 10, bestseller: true,
    text: [
      'Fianitli solitaire: klassik shakl, hamyonbop narx. Tosh laboratoriyada o‘stirilgan.',
      'Солитер с фианитом: классическая форма по доступной цене. Камень выращен в лаборатории.',
      'A zirconia solitaire with a classic shape at an accessible price. The stone is laboratory grown.',
    ],
  },
  {
    slug: 'lumiere-zumrad', sku: 'RL-LU804', name: ['Lumière Zumrad', 'Lumière Изумруд', 'Lumière Emerald'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'HALO', width: 2.1, stone: { type: 'EMERALD', shape: 'PEAR', carat: 1 } },
    metals: [Y, R], purities: [585], weight: 3.2, labor: 2300000, isNew: true,
    text: [
      'Tomchi shaklidagi zumrad va brilliantlar konturi. Rang iliq oltin bilan yumshoq uyg‘unlashadi.',
      'Изумруд-капля в контуре бриллиантов. Цвет мягко сочетается с тёплым золотом.',
      'A pear-shaped emerald outlined in diamonds, softened by warm gold.',
    ],
  },
  {
    slug: 'lumiere-minimal', sku: 'RL-LU805', name: ['Lumière Minimal', 'Lumière Минимал', 'Lumière Minimal'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['brilliant', 'ayollar'],
    look: { shape: 'BEZEL', width: 2.4, stone: { type: 'DIAMOND', shape: 'ROUND', carat: 0.25 } },
    metals: [Y, R, W], purities: [585], weight: 2.6, labor: 1100000, isNew: true, featured: true, glb: true,
    text: [
      'Kichik brilliant silliq gardishda. Har kuni, hech qanday maxsus sababsiz taqiladigan uzuk.',
      'Небольшой бриллиант в гладкой закрепке. Кольцо на каждый день, без особого повода.',
      'A small diamond in a smooth bezel. A ring for every day, no occasion needed.',
    ],
  },
  {
    slug: 'imperial-brilliant', sku: 'RL-IM305', name: ['Imperial Brilliant', 'Imperial Бриллиант', 'Imperial Diamond'],
    collection: 'imperial', gender: 'MEN', categories: ['erkaklar', 'brilliant'],
    look: { shape: 'BEZEL', width: 6, stone: { type: 'DIAMOND', shape: 'PRINCESS', carat: 0.5 }, size: 20 },
    metals: [W, Y], purities: [585, 750], weight: 9, labor: 2200000,
    text: [
      'Keng halqaga botirib o‘rnatilgan kvadrat brilliant. Kuchli, lekin sokin ko‘rinish.',
      'Квадратный бриллиант утоплен в широкую шинку. Сильный, но спокойный образ.',
      'A square diamond set low in a wide band. Strong yet quiet.',
    ],
  },
  {
    slug: 'amore-vada', sku: 'RL-AM404', name: ['Amore Va’da', 'Amore Обещание', 'Amore Promise'],
    collection: 'amore', gender: 'COUPLE', categories: ['juftlik', 'unashtiruv'],
    look: { shape: 'SOLITAIRE', width: 2.2, stone: { type: 'DIAMOND', shape: 'ROUND', carat: 0.5 }, pair: { shape: 'PLAIN', stone: null, width: 5, size: 20 } },
    metals: [W, R], purities: [585, 750], weight: 8.3, labor: 2500000,
    text: [
      'Unashtiruv uzugi va unga mos erkaklar halqasi. Narx ikkala uzuk uchun ko‘rsatilgan.',
      'Помолвочное кольцо и мужская пара к нему. Цена указана за оба кольца.',
      'An engagement ring with a matching men’s band. The price covers both rings.',
    ],
  },
  {
    slug: 'riviera-yoqut', sku: 'RL-RV205', name: ['Riviera Yoqut', 'Riviera Рубин', 'Riviera Ruby'],
    collection: 'riviera', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'ETERNITY', width: 2.6, stone: { type: 'RUBY', shape: 'ROUND', carat: 1.5 } },
    metals: [Y, R], purities: [585], weight: 2.8, labor: 2100000,
    text: [
      'Yoqutlar uzluksiz terilgan halqa. Sariq yoki pushti oltinda qizil rang yanada iliqroq ko‘rinadi.',
      'Непрерывная линия рубинов. В жёлтом или розовом золоте красный выглядит ещё теплее.',
      'An unbroken line of rubies. In yellow or rose gold the red looks even warmer.',
    ],
  },
  {
    slug: 'lumiere-retro', sku: 'RL-LU806', name: ['Lumière Retro', 'Lumière Ретро', 'Lumière Vintage'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['ayollar', 'unashtiruv'],
    look: { shape: 'SOLITAIRE', width: 3, pattern: 'islimi', milgrain: true, stone: { type: 'ZIRCONIA', shape: 'CUSHION', carat: 1 } },
    metals: [Y, W], purities: [585], weight: 3.5, labor: 1200000, discount: 20,
    text: [
      'O‘tgan asr uslubidagi uzuk: yumshoq burchakli tosh, o‘yma halqa va donador hoshiya.',
      'Кольцо в духе прошлого века: камень с мягкими углами, гравированная шинка и зернь.',
      'A ring in the style of the last century, with a soft-cornered stone, engraved band and beaded edges.',
    ],
  },
];

/** Yangi buyumlar oxirida: avval yozilganlarining tartibi o'zgarmaydi. */
export const additions: SeedProduct[] = [...moreRings, ...jewels];
export const products: SeedProduct[] = [...rings, ...additions];

export const metalKey = ({ metal, accent }: { metal: MetalCode; accent?: MetalCode }) =>
  (accent ? `${metal}-${accent}` : metal).toLowerCase();
