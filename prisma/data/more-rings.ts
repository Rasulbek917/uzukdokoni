import type { SeedProduct } from './products';

/** Ikkinchi to'lqin uzuklari. */
const Y = { metal: 'YELLOW' } as const;
const W = { metal: 'WHITE' } as const;
const R = { metal: 'ROSE' } as const;

export const moreRings: SeedProduct[] = [
  {
    slug: 'aurelia-princess', sku: 'RL-AU104', name: ['Aurelia Princess', 'Aurelia Princess', 'Aurelia Princess'],
    collection: 'aurelia', gender: 'WOMEN', categories: ['ayollar', 'unashtiruv', 'brilliant'],
    look: { shape: 'SOLITAIRE', width: 2.2, pave: true, stone: { type: 'DIAMOND', shape: 'PRINCESS', carat: 0.75 } },
    metals: [W, Y], purities: [585, 750], weight: 3.1, labor: 1_900_000, isNew: true, featured: true,
    text: [
      'To‘rtburchak princess kesimdagi brilliant va yelkalarda mayda toshlar qatori.',
      'Бриллиант квадратной огранки «принцесса» и дорожка мелких камней на шинке.',
      'A square princess-cut diamond with a line of small stones along the band.',
    ],
  },
  {
    slug: 'aurelia-kushon', sku: 'RL-AU105', name: ['Aurelia Kushon', 'Aurelia Кушон', 'Aurelia Cushion'],
    collection: 'aurelia', gender: 'WOMEN', categories: ['ayollar', 'unashtiruv', 'brilliant'],
    look: { shape: 'SOLITAIRE', width: 2.1, stone: { type: 'DIAMOND', shape: 'CUSHION', carat: 1 } },
    metals: [Y, R], purities: [585, 750], weight: 2.9, labor: 1_700_000, isNew: true,
    text: [
      'Burchaklari yumshatilgan kushon kesim. Bezaksiz halqa butun e’tiborni toshga qoldiradi.',
      'Огранка «кушон» со смягчёнными углами. Гладкая шинка оставляет всё внимание камню.',
      'A cushion cut with softened corners. The plain band leaves all the attention to the stone.',
    ],
  },
  {
    slug: 'riviera-zumrad', sku: 'RL-RV206', name: ['Riviera Zumrad', 'Riviera Изумруд', 'Riviera Emerald'],
    collection: 'riviera', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'ETERNITY', width: 2.6, stone: { type: 'EMERALD', shape: 'ROUND', carat: 1.5 } },
    metals: [Y, W], purities: [585, 750], weight: 3.1, labor: 3_200_000, isNew: true, bestseller: true,
    text: [
      'Zumradlar halqa bo‘ylab uzluksiz terilgan. Yakka ham, brilliantli halqa yonida ham taqiladi.',
      'Изумруды уложены по всей окружности. Носите отдельно или рядом с бриллиантовой дорожкой.',
      'Emeralds set the whole way around. Wear it alone or next to a diamond band.',
    ],
  },
  {
    slug: 'riviera-oval', sku: 'RL-RV207', name: ['Riviera Oval', 'Riviera Овал', 'Riviera Oval'],
    collection: 'riviera', gender: 'WOMEN', categories: ['ayollar', 'nikoh', 'brilliant'],
    look: { shape: 'ETERNITY', width: 3, stone: { type: 'DIAMOND', shape: 'OVAL', carat: 2 } },
    metals: [W, R], purities: [585, 750], weight: 3.4, labor: 3_900_000, isNew: true,
    text: [
      'Oval brilliantlar aylana bo‘ylab yonma-yon. Dumaloq toshlarga qaraganda yumshoqroq ritm.',
      'Овальные бриллианты по всей окружности. Ритм мягче, чем у круглых камней.',
      'Oval diamonds side by side around the band, with a softer rhythm than round stones.',
    ],
  },
  {
    slug: 'imperial-zumrad', sku: 'RL-IM306', name: ['Imperial Zumrad', 'Imperial Изумруд', 'Imperial Emerald'],
    collection: 'imperial', gender: 'MEN', categories: ['erkaklar'],
    look: { shape: 'BEZEL', width: 5.6, pattern: 'girih', stone: { type: 'EMERALD', shape: 'EMERALD', carat: 1.5 }, size: 20 },
    metals: [Y, W], purities: [585], weight: 10.2, labor: 3_400_000, isNew: true, featured: true,
    text: [
      'Gardishdagi zumrad va halqa bo‘ylab girih o‘ymasi. Erkaklar uchun vazmin uzuk.',
      'Изумруд в глухой закрепке и резьба гирих по шинке. Солидное мужское кольцо.',
      'A bezel-set emerald with girih carving along the band. A weighty ring for men.',
    ],
  },
  {
    slug: 'imperial-klassik', sku: 'RL-IM307', name: ['Imperial Klassik', 'Imperial Классик', 'Imperial Classic'],
    collection: 'imperial', gender: 'MEN', categories: ['erkaklar', 'nikoh'],
    look: { shape: 'PLAIN', width: 6, milgrain: true, stone: null, size: 20 },
    metals: [Y, W, R], purities: [585, 750], weight: 8.1, labor: 1_200_000, isNew: true, bestseller: true,
    text: [
      '6 mm enli silliq halqa, chetlarida donador hoshiya. Kundalik nikoh uzugi sifatida qulay.',
      'Гладкое кольцо шириной 6 мм с зернистым кантом. Удобно как обручальное на каждый день.',
      'A smooth 6 mm band with beaded edges, comfortable as an everyday wedding ring.',
    ],
  },
  {
    slug: 'amore-pushti-yurak', sku: 'RL-AM405', name: ['Amore Brilliant Yurak', 'Amore Бриллиантовое сердце', 'Amore Diamond Heart'],
    collection: 'amore', gender: 'WOMEN', categories: ['ayollar', 'unashtiruv', 'brilliant'],
    look: { shape: 'SOLITAIRE', width: 2, pave: true, stone: { type: 'DIAMOND', shape: 'HEART', carat: 1 } },
    metals: [R, W], purities: [585, 750], weight: 3, labor: 2_100_000, isNew: true,
    text: [
      'Yurak kesimidagi bir karatli brilliant, yelkalarda mayda toshlar.',
      'Бриллиант в один карат в форме сердца и мелкие камни на шинке.',
      'A one-carat heart-cut diamond with small stones along the shoulders.',
    ],
  },
  {
    slug: 'amore-yoqut-halo', sku: 'RL-AM406', name: ['Amore Yoqut Halo', 'Amore Рубин Halo', 'Amore Ruby Halo'],
    collection: 'amore', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'HALO', width: 2.1, stone: { type: 'RUBY', shape: 'ROUND', carat: 1 } },
    metals: [R, Y], purities: [585, 750], weight: 3.2, labor: 2_300_000, isNew: true, bestseller: true,
    text: [
      'Dumaloq yoqut brilliantlar gardishida. Amore Yoqut kuloni bilan birga taqiladi.',
      'Круглый рубин в ореоле бриллиантов. Сочетается с подвеской Amore с рубином.',
      'A round ruby in a diamond halo. Made to sit beside the Amore Ruby pendant.',
    ],
  },
  {
    slug: 'eternity-girih-juftlik', sku: 'RL-ET505', name: ['Eternity Girih juftlik', 'Eternity Гирих, пара', 'Eternity Girih Pair'],
    collection: 'eternity', gender: 'COUPLE', categories: ['juftlik', 'nikoh'],
    look: { shape: 'PLAIN', width: 4, pattern: 'girih', milgrain: true, stone: null, pair: { width: 6, size: 20 } },
    metals: [Y, W], purities: [585], weight: 12.6, labor: 3_600_000, isNew: true, featured: true,
    text: [
      'Bir xil girih naqshi ikki xil enda: unga 4 mm, unga 6 mm. Narx ikki uzuk uchun.',
      'Один орнамент гирих в двух ширинах: 4 мм и 6 мм. Цена за два кольца.',
      'One girih pattern in two widths, 4 mm and 6 mm. The price covers both rings.',
    ],
  },
  {
    slug: 'celeste-safir-tomchi', sku: 'RL-CE605', name: ['Celeste Safir Tomchi', 'Celeste Сапфировая капля', 'Celeste Sapphire Drop'],
    collection: 'celeste', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'HALO', width: 2, pave: true, stone: { type: 'SAPPHIRE', shape: 'PEAR', carat: 1 } },
    metals: [W, R], purities: [585, 750], weight: 3.1, labor: 2_600_000, isNew: true,
    text: [
      'Tomchi shaklidagi safir, atrofida va yelkalarda mayda brilliantlar.',
      'Сапфир в форме капли, вокруг него и на шинке мелкие бриллианты.',
      'A pear-cut sapphire with small diamonds around it and along the band.',
    ],
  },
  {
    slug: 'celeste-oq-tun', sku: 'RL-CE606', name: ['Celeste Oq Tun', 'Celeste Белая ночь', 'Celeste White Night'],
    collection: 'celeste', gender: 'WOMEN', categories: ['ayollar', 'unashtiruv', 'brilliant'],
    look: { shape: 'HALO', width: 2.2, pave: true, stone: { type: 'DIAMOND', shape: 'EMERALD', carat: 1 } },
    metals: [W, Y], purities: [585, 750], weight: 3.4, labor: 2_700_000, isNew: true,
    text: [
      'Pog‘onali kesimdagi brilliant va uni o‘rab turgan mayda toshlar. Nuri sokin, chiziqlari aniq.',
      'Бриллиант ступенчатой огранки в обрамлении мелких камней. Спокойный блеск и чёткие линии.',
      'A step-cut diamond framed by small stones. A calm light and clear lines.',
    ],
  },
  {
    slug: 'majestic-yoqut-trio', sku: 'RL-MJ706', name: ['Majestic Yoqut Trio', 'Majestic Рубин Трио', 'Majestic Ruby Trio'],
    collection: 'majestic', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'SOLITAIRE', width: 2.4, sides: 'DIAMOND', stone: { type: 'RUBY', shape: 'OVAL', carat: 1.5 } },
    metals: [Y, W], purities: [585, 750], weight: 3.9, labor: 2_600_000, isNew: true,
    text: [
      'O‘rtada oval yoqut, ikki yonida brilliantlar. Uch toshli klassik shakl.',
      'Овальный рубин в центре и два бриллианта по бокам. Классика с тремя камнями.',
      'An oval ruby at the centre with a diamond on each side. The classic three-stone form.',
    ],
  },
  {
    slug: 'majestic-zumrad-tomchi', sku: 'RL-MJ707', name: ['Majestic Zumrad Trio', 'Majestic Изумруд Трио', 'Majestic Emerald Trio'],
    collection: 'majestic', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'SOLITAIRE', width: 2.4, sides: 'DIAMOND', stone: { type: 'EMERALD', shape: 'CUSHION', carat: 1.5 } },
    metals: [Y, R], purities: [585, 750], weight: 3.9, labor: 2_600_000, isNew: true,
    text: [
      'Kushon kesimdagi zumrad ikki brilliant orasida. Sariq oltinda yashil rang iliqroq.',
      'Изумруд огранки «кушон» между двумя бриллиантами. В жёлтом золоте зелёный теплее.',
      'A cushion-cut emerald between two diamonds. Yellow gold warms the green.',
    ],
  },
  {
    slug: 'lumiere-safir', sku: 'RL-LU807', name: ['Lumière Safir', 'Lumière Сапфир', 'Lumière Sapphire'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['ayollar'],
    look: { shape: 'BEZEL', width: 2.4, stone: { type: 'SAPPHIRE', shape: 'ROUND', carat: 0.5 } },
    metals: [Y, W, R], purities: [585], weight: 2.6, labor: 1_100_000, discount: 10, bestseller: true,
    text: [
      'Silliq gardishdagi kichik safir. Past o‘rnatilgan, har kuni taqishga qulay.',
      'Небольшой сапфир в гладкой оправе. Низкая посадка, удобно каждый день.',
      'A small sapphire in a smooth bezel, set low and easy to wear every day.',
    ],
  },
];
