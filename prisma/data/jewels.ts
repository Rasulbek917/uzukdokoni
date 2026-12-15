import type { SeedProduct } from './products';

/** Bilaguzuk, kulon, kolye va zanjirlar. O'lchamlar — uzunlik, sm × 10. */
const Y = { metal: 'YELLOW' } as const;
const W = { metal: 'WHITE' } as const;
const R = { metal: 'ROSE' } as const;
const WRIST = [160, 170, 180, 190];
const WRIST_MEN = [190, 200, 210, 220];
const NECK = [400, 450, 500];
const NECK_MEN = [500, 550, 600];

const bracelets: SeedProduct[] = [
  {
    slug: 'riviera-tennis-bilaguzuk', sku: 'RL-BR201', name: ['Riviera Tennis bilaguzuk', 'Теннисный браслет Riviera', 'Riviera Tennis Bracelet'],
    collection: 'riviera', gender: 'WOMEN', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 3.4, tennis: { type: 'DIAMOND', shape: 'ROUND', carat: 0.06 } },
    gem: { type: 'DIAMOND', shape: 'ROUND', carat: 3, small: true }, sizes: WRIST,
    metals: [W, Y, R], purities: [585, 750], weight: 10.4, labor: 6_800_000, bestseller: true, featured: true, isNew: true, frames: true,
    text: [
      'Bir xil brilliantlar bilakni uzluksiz chiziq bo‘lib o‘rab turadi. Har bir tosh alohida bo‘g‘inda, shuning uchun bilaguzuk matodek egiladi.',
      'Одинаковые бриллианты обнимают запястье непрерывной линией. Каждый камень сидит в отдельном звене, поэтому браслет гнётся мягко, как ткань.',
      'Matched diamonds circle the wrist in one unbroken line. Each stone sits in its own link, so the bracelet drapes like fabric.',
    ],
  },
  {
    slug: 'majestic-safir-bilaguzuk', sku: 'RL-BR701', name: ['Majestic Safir bilaguzuk', 'Браслет Majestic с сапфирами', 'Majestic Sapphire Bracelet'],
    collection: 'majestic', gender: 'WOMEN', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 4, tennis: { type: 'SAPPHIRE', shape: 'OVAL', carat: 0.14 } },
    gem: { type: 'SAPPHIRE', shape: 'OVAL', carat: 5.6, small: true }, sizes: WRIST,
    metals: [W, Y], purities: [585, 750], weight: 12.2, labor: 7_400_000, featured: true, isNew: true,
    text: [
      'Oval safirlar yonma-yon terilgan bilaguzuk. To‘q ko‘k rang oq oltinda sovuqroq, sariq oltinda chuqurroq ko‘rinadi.',
      'Браслет из овальных сапфиров, уложенных в ряд. В белом золоте синий выглядит холоднее, в жёлтом глубже.',
      'Oval sapphires set side by side. The blue reads cooler in white gold and deeper in yellow.',
    ],
  },
  {
    slug: 'aurelia-panser-bilaguzuk', sku: 'RL-BR101', name: ['Aurelia Panser bilaguzuk', 'Браслет Aurelia Панцирь', 'Aurelia Curb Bracelet'],
    collection: 'aurelia', gender: 'UNISEX', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 6, chain: 'CURB' }, sizes: [170, 180, 190, 200],
    metals: [Y, W, R], purities: [585, 750], weight: 11.6, labor: 2_100_000, bestseller: true, isNew: true, frames: true,
    text: [
      'Panser to‘qimali zanjir bilaguzuk. Bo‘g‘inlar bir-biriga zich yotadi, yuzasi tekis va kiyimga ilinmaydi.',
      'Браслет панцирного плетения. Звенья лежат плотно, поверхность ровная и не цепляется за одежду.',
      'A curb-link bracelet. The links lie close together, so the surface stays flat and never catches on clothing.',
    ],
  },
  {
    slug: 'imperial-panser-bilaguzuk', sku: 'RL-BR301', name: ['Imperial Panser bilaguzuk', 'Браслет Imperial Панцирь', 'Imperial Curb Bracelet'],
    collection: 'imperial', gender: 'MEN', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 9, chain: 'CURB' }, sizes: WRIST_MEN,
    metals: [Y, W], purities: [585], weight: 28.5, labor: 3_600_000, isNew: true,
    text: [
      'Erkaklar uchun 9 mm enli vazmin zanjir. Bilakda o‘z og‘irligi bilan tekis turadi.',
      'Массивная мужская цепь шириной 9 мм. Ровно лежит на запястье под собственным весом.',
      'A substantial 9 mm chain for men that settles flat on the wrist under its own weight.',
    ],
  },
  {
    slug: 'aurelia-yaxlit-bilaguzuk', sku: 'RL-BR102', name: ['Aurelia yaxlit bilaguzuk', 'Жёсткий браслет Aurelia', 'Aurelia Bangle'],
    collection: 'aurelia', gender: 'WOMEN', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 5, bangle: { shape: 'PLAIN', width: 3.4, stone: null } }, sizes: WRIST,
    metals: [Y, R, W], purities: [585, 750], weight: 14.8, labor: 1_900_000, bestseller: true, isNew: true,
    text: [
      'Bezaksiz yaxlit halqa. Yakka taqilganda sokin, ikki-uchtasi birga taqilganda mayin jaranglaydi.',
      'Гладкий жёсткий браслет без декора. Один смотрится спокойно, два или три вместе мягко звенят.',
      'A plain, solid bangle. Quiet on its own, with a soft chime when two or three are worn together.',
    ],
  },
  {
    slug: 'imperial-girih-bilaguzuk', sku: 'RL-BR302', name: ['Imperial Girih bilaguzuk', 'Браслет Imperial Гирих', 'Imperial Girih Bangle'],
    collection: 'imperial', gender: 'UNISEX', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 9.6, bangle: { shape: 'PLAIN', width: 6.4, stone: null, pattern: 'girih', milgrain: true } }, sizes: [170, 180, 190, 200],
    metals: [Y, W], purities: [585], weight: 27.4, labor: 4_800_000, featured: true, isNew: true, frames: true,
    text: [
      'Samarqand koshinlaridagi girih naqshi keng halqaga aylana bo‘ylab o‘yilgan, chetlari donador hoshiya bilan tugaydi.',
      'Орнамент гирих с самаркандских изразцов вырезан по всей окружности широкого браслета, края обведены зернью.',
      'The girih pattern of Samarkand tilework, carved around a wide bangle and finished with beaded edges.',
    ],
  },
  {
    slug: 'eternity-islimi-bilaguzuk', sku: 'RL-BR501', name: ['Eternity Islimi bilaguzuk', 'Браслет Eternity Ислими', 'Eternity Islimi Bangle'],
    collection: 'eternity', gender: 'WOMEN', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 7.2, bangle: { shape: 'PLAIN', width: 4.8, stone: null, pattern: 'islimi', milgrain: true } }, sizes: WRIST,
    metals: [R, Y], purities: [585], weight: 20.6, labor: 4_200_000, isNew: true,
    text: [
      'Islimiy novdalar yaxlit halqa bo‘ylab uzilmay davom etadi. Kelin sarposiga mos keladigan bilaguzuk.',
      'Побеги ислими тянутся по всему браслету без разрыва. Подходит к свадебному наряду.',
      'Islimi vines run around the bangle without a break. A natural match for wedding dress.',
    ],
  },
  {
    slug: 'majestic-zumrad-bilaguzuk', sku: 'RL-BR702', name: ['Majestic Zumrad bilaguzuk', 'Браслет Majestic с изумрудами', 'Majestic Emerald Cuff'],
    collection: 'majestic', gender: 'WOMEN', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 4, cuff: { stone: { type: 'EMERALD', shape: 'ROUND', carat: 0.6 } } },
    gem: { type: 'EMERALD', shape: 'ROUND', carat: 1.2, small: true }, sizes: [160, 170, 180],
    metals: [Y, W], purities: [585, 750], weight: 16.9, labor: 3_900_000, isNew: true,
    text: [
      'Ochiq bilaguzuk, ikki uchida bittadan zumrad. Qulfi yo‘q: yon tomondan kiyiladi.',
      'Открытый браслет с изумрудом на каждом конце. Замка нет: надевается сбоку.',
      'An open cuff with an emerald at each end. No clasp, it slips on from the side.',
    ],
  },
  {
    slug: 'lumiere-ochiq-bilaguzuk', sku: 'RL-BR801', name: ['Lumière ochiq bilaguzuk', 'Открытый браслет Lumière', 'Lumière Open Cuff'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 3, cuff: {} }, sizes: [160, 170, 180],
    metals: [R, Y, W], purities: [585], weight: 9.2, labor: 1_300_000, discount: 10,
    text: [
      'Uchlari silliq shar bilan tugagan ingichka ochiq halqa. Yengil, har kuni taqishga qulay.',
      'Тонкий открытый браслет с гладкими шариками на концах. Лёгкий, удобный на каждый день.',
      'A slim open cuff finished with two polished spheres. Light enough for every day.',
    ],
  },
  {
    slug: 'lumiere-nur-bilaguzuk', sku: 'RL-BR802', name: ['Lumière Nur bilaguzuk', 'Браслет Lumière Сияние', 'Lumière Station Bracelet'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 2.2, chain: 'CABLE', stations: { type: 'DIAMOND', shape: 'ROUND', carat: 0.16, count: 7 } },
    gem: { type: 'DIAMOND', shape: 'ROUND', carat: 1.12, small: true }, sizes: WRIST,
    metals: [Y, W, R], purities: [585], weight: 4.1, labor: 1_700_000, bestseller: true, isNew: true,
    text: [
      'Nozik zanjirda bir tekis joylashgan yettita brilliant. Toshlar silliq gardishda, sochga ham, yengga ham ilinmaydi.',
      'Семь бриллиантов на тонкой цепочке через равные промежутки. Гладкая глухая закрепка не цепляется ни за волосы, ни за рукав.',
      'Seven diamonds spaced evenly along a fine chain. Smooth bezels keep hair and sleeves from catching.',
    ],
  },
  {
    slug: 'amore-arqon-bilaguzuk', sku: 'RL-BR401', name: ['Amore Arqon bilaguzuk', 'Браслет Amore Жгут', 'Amore Rope Bracelet'],
    collection: 'amore', gender: 'WOMEN', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 4.4, chain: 'ROPE' }, sizes: WRIST,
    metals: [Y, R], purities: [585], weight: 8.7, labor: 1_800_000,
    text: [
      'To‘rtta oltin sim arqondek eshilgan. Har bir burama yorug‘likni alohida qaytaradi.',
      'Четыре золотые нити скручены в жгут. Каждый виток ловит свет по-своему.',
      'Four gold strands twisted into a rope. Every turn catches the light on its own.',
    ],
  },
  {
    slug: 'celeste-halqa-bilaguzuk', sku: 'RL-BR601', name: ['Celeste Halqa bilaguzuk', 'Браслет Celeste Звенья', 'Celeste Link Bracelet'],
    collection: 'celeste', gender: 'WOMEN', categories: ['bilaguzuklar'],
    jewel: { kind: 'BRACELET', width: 5.4, chain: 'CLIP' }, sizes: WRIST,
    metals: [Y, W], purities: [585], weight: 7.9, labor: 1_600_000, isNew: true,
    text: [
      'Cho‘zinchoq yirik halqalardan zamonaviy zanjir. Ichi bo‘sh joy ko‘p, shuning uchun hajmi katta, vazni yengil.',
      'Современная цепь из крупных вытянутых звеньев. Много воздуха: объём заметный, вес небольшой.',
      'A modern chain of large elongated links. Plenty of open space gives it presence without weight.',
    ],
  },
];

const necklaces: SeedProduct[] = [
  {
    slug: 'aurelia-solitaire-kulon', sku: 'RL-NK101', name: ['Aurelia Solitaire kulon', 'Подвеска Aurelia Солитер', 'Aurelia Solitaire Pendant'],
    collection: 'aurelia', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 1.5, chain: 'CABLE', pendant: { shape: 'SOLITAIRE', stone: { type: 'DIAMOND', shape: 'ROUND', carat: 0.75 } } },
    gem: { type: 'DIAMOND', shape: 'ROUND', carat: 0.75 }, sizes: NECK,
    metals: [W, Y, R], purities: [585, 750], weight: 3.4, labor: 1_600_000, bestseller: true, featured: true, isNew: true,
    text: [
      'Nozik zanjirda bitta dumaloq brilliant. Aurelia uzugi bilan bir xil olti changakli o‘rnatish, birga taqishga mo‘ljallangan.',
      'Один круглый бриллиант на тонкой цепочке. Та же закрепка на шести крапанах, что у кольца Aurelia: их можно носить вместе.',
      'A single round diamond on a fine chain, held by the same six prongs as the Aurelia ring so the two can be worn together.',
    ],
  },
  {
    slug: 'celeste-safir-kulon', sku: 'RL-NK601', name: ['Celeste Safir kulon', 'Подвеска Celeste с сапфиром', 'Celeste Sapphire Pendant'],
    collection: 'celeste', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 1.5, chain: 'CABLE', pendant: { shape: 'HALO', stone: { type: 'SAPPHIRE', shape: 'OVAL', carat: 1.5 } } },
    gem: { type: 'SAPPHIRE', shape: 'OVAL', carat: 1.5 }, sizes: NECK,
    metals: [W, Y], purities: [585, 750], weight: 4.3, labor: 4_100_000, bestseller: true, featured: true, isNew: true,
    text: [
      'Oval safir mayda brilliantlar gardishida. Celeste Safir uzugi bilan to‘liq to‘plam bo‘ladi.',
      'Овальный сапфир в ореоле мелких бриллиантов. Вместе с кольцом Celeste Сапфир составляет полный гарнитур.',
      'An oval sapphire in a halo of small diamonds. Pairs with the Celeste Sapphire ring as a complete set.',
    ],
  },
  {
    slug: 'majestic-zumrad-kulon', sku: 'RL-NK701', name: ['Majestic Zumrad kulon', 'Подвеска Majestic с изумрудом', 'Majestic Emerald Pendant'],
    collection: 'majestic', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 1.6, chain: 'CABLE', pendant: { shape: 'HALO', stone: { type: 'EMERALD', shape: 'EMERALD', carat: 1.5 } } },
    gem: { type: 'EMERALD', shape: 'EMERALD', carat: 1.5 }, sizes: NECK,
    metals: [Y, W], purities: [585, 750], weight: 4.6, labor: 4_300_000, featured: true, isNew: true,
    text: [
      'Pog‘onali kesimdagi zumrad brilliantlar orasida. To‘y va bayram libosiga yakka taqinchoq sifatida yetadi.',
      'Изумруд ступенчатой огранки в окружении бриллиантов. К праздничному наряду его достаточно одного.',
      'A step-cut emerald framed by diamonds. Enough on its own for a wedding or a formal evening.',
    ],
  },
  {
    slug: 'amore-yurak-kulon', sku: 'RL-NK401', name: ['Amore Yurak kulon', 'Подвеска Amore Сердце', 'Amore Heart Pendant'],
    collection: 'amore', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 1.4, chain: 'CABLE', pendant: { shape: 'HEART', radius: 7 } }, sizes: NECK,
    metals: [R, Y, W], purities: [585], weight: 4.8, labor: 1_100_000, bestseller: true, isNew: true,
    text: [
      'Bo‘rtiq silliq yurak nozik zanjirda. Ortiqcha bezaksiz, har kungi kiyimga ham, bayram libosiga ham yarashadi.',
      'Объёмное гладкое сердце на тонкой цепочке. Без лишнего декора: подходит и к повседневной, и к праздничной одежде.',
      'A smooth, rounded heart on a fine chain. Plain enough for every day, polished enough for an occasion.',
    ],
  },
  {
    slug: 'amore-yoqut-kulon', sku: 'RL-NK402', name: ['Amore Yoqut kulon', 'Подвеска Amore с рубином', 'Amore Ruby Pendant'],
    collection: 'amore', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 1.5, chain: 'CABLE', pendant: { shape: 'HALO', stone: { type: 'RUBY', shape: 'HEART', carat: 1 } } },
    gem: { type: 'RUBY', shape: 'HEART', carat: 1 }, sizes: NECK,
    metals: [R, W], purities: [585, 750], weight: 4.1, labor: 4_000_000, isNew: true,
    text: [
      'Yurak shaklidagi yoqut brilliantlar hoshiyasida. Pushti oltinda qizil rang yumshoqroq ko‘rinadi.',
      'Рубин в форме сердца в обрамлении бриллиантов. В розовом золоте красный выглядит мягче.',
      'A heart-cut ruby edged with diamonds. Rose gold softens the red.',
    ],
  },
  {
    slug: 'lumiere-tomchi-kulon', sku: 'RL-NK801', name: ['Lumière Tomchi kulon', 'Подвеска Lumière Капля', 'Lumière Drop Pendant'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 1.4, chain: 'CABLE', pendant: { shape: 'BEZEL', stone: { type: 'DIAMOND', shape: 'PEAR', carat: 0.5 } } },
    gem: { type: 'DIAMOND', shape: 'PEAR', carat: 0.5 }, sizes: NECK,
    metals: [Y, W], purities: [585], weight: 3.2, labor: 1_300_000, isNew: true,
    text: [
      'Tomchi shaklidagi brilliant silliq oltin gardishda. Past o‘rnatilgan, bo‘yinga yotib turadi.',
      'Бриллиант-капля в гладкой золотой оправе. Посадка низкая, подвеска лежит на шее ровно.',
      'A pear-cut diamond in a smooth gold bezel, set low so it rests flat against the skin.',
    ],
  },
  {
    slug: 'imperial-girih-medalyon', sku: 'RL-NK301', name: ['Imperial Girih medalyon', 'Медальон Imperial Гирих', 'Imperial Girih Medallion'],
    collection: 'imperial', gender: 'UNISEX', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 2, chain: 'CABLE', pendant: { shape: 'MEDAL', radius: 9, pattern: 'girih' } }, sizes: [450, 500, 550],
    metals: [Y, W], purities: [585], weight: 9.3, labor: 2_400_000, featured: true, isNew: true,
    text: [
      'Girih naqshi o‘yilgan dumaloq medalyon, chetida donador hoshiya. Ayollarga ham, erkaklarga ham mos.',
      'Круглый медальон с орнаментом гирих и кантом из зерни. Подходит и женщинам, и мужчинам.',
      'A round medallion carved with girih and edged in fine beading. Worn by women and men alike.',
    ],
  },
  {
    slug: 'eternity-islimi-medalyon', sku: 'RL-NK501', name: ['Eternity Islimi medalyon', 'Медальон Eternity Ислими', 'Eternity Islimi Medallion'],
    collection: 'eternity', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 1.7, chain: 'CABLE', pendant: { shape: 'MEDAL', radius: 8, pattern: 'islimi', stone: { type: 'RUBY', shape: 'ROUND', carat: 0.25 } } },
    gem: { type: 'RUBY', shape: 'ROUND', carat: 0.25 }, sizes: NECK,
    metals: [Y, R], purities: [585], weight: 7.8, labor: 2_300_000, isNew: true,
    text: [
      'Islimiy o‘yma o‘rtasida bitta yoqut. Eski zargarlik ruhidagi, lekin yengil taqinchoq.',
      'Рубин в центре резьбы ислими. Украшение в духе старых мастеров, но лёгкое.',
      'A ruby at the heart of islimi carving. The spirit of old jewellery at a light weight.',
    ],
  },
  {
    slug: 'celeste-hilol-kulon', sku: 'RL-NK602', name: ['Celeste Hilol kulon', 'Подвеска Celeste Полумесяц', 'Celeste Crescent Pendant'],
    collection: 'celeste', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 1.4, chain: 'CABLE', pendant: { shape: 'CRESCENT', radius: 8, stone: { type: 'DIAMOND', shape: 'ROUND', carat: 0.2 } } },
    gem: { type: 'DIAMOND', shape: 'ROUND', carat: 0.25, small: true }, sizes: NECK,
    metals: [Y, W, R], purities: [585], weight: 4.2, labor: 1_900_000, bestseller: true, isNew: true,
    text: [
      'Yangi oy shaklidagi kulon, keng tomonida to‘qqizta mayda brilliant. Sovg‘a uchun qulay tanlov.',
      'Подвеска в форме молодого месяца с девятью мелкими бриллиантами. Хороший выбор для подарка.',
      'A new-moon pendant with nine small diamonds along its wide edge. An easy choice for a gift.',
    ],
  },
  {
    slug: 'majestic-yulduz-kulon', sku: 'RL-NK702', name: ['Majestic Yulduz kulon', 'Подвеска Majestic Звезда', 'Majestic Star Pendant'],
    collection: 'majestic', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 1.6, chain: 'CABLE', pendant: { shape: 'STAR', radius: 8.5, stone: { type: 'EMERALD', shape: 'ROUND', carat: 0.25 } } },
    gem: { type: 'EMERALD', shape: 'ROUND', carat: 0.25 }, sizes: NECK,
    metals: [Y, W], purities: [585], weight: 6.1, labor: 1_900_000, isNew: true,
    text: [
      'Registon peshtoqlaridagi sakkiz qirrali yulduz, markazida zumrad.',
      'Восьмиконечная звезда с порталов Регистана и изумруд в центре.',
      'The eight-pointed star of the Registan portals with an emerald at its centre.',
    ],
  },
  {
    slug: 'riviera-tennis-kolye', sku: 'RL-NK201', name: ['Riviera Tennis kolye', 'Теннисное колье Riviera', 'Riviera Tennis Necklace'],
    collection: 'riviera', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 3.4, tennis: { type: 'DIAMOND', shape: 'ROUND', carat: 0.06 } },
    gem: { type: 'DIAMOND', shape: 'ROUND', carat: 7.5, small: true }, sizes: NECK,
    metals: [W, Y], purities: [585, 750], weight: 21.5, labor: 14_500_000, featured: true, isNew: true,
    text: [
      'Bo‘yinni to‘liq o‘rab turadigan brilliant qatori. Riviera bilaguzugi bilan bir xil toshlardan yig‘ilgan.',
      'Линия бриллиантов вокруг всей шеи. Собрано из тех же камней, что и браслет Riviera.',
      'A full line of diamonds around the neck, set with the same stones as the Riviera bracelet.',
    ],
  },
  {
    slug: 'lumiere-nur-kolye', sku: 'RL-NK802', name: ['Lumière Nur kolye', 'Колье Lumière Сияние', 'Lumière Station Necklace'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 1.7, chain: 'CABLE', stations: { type: 'DIAMOND', shape: 'ROUND', carat: 0.2, count: 11 } },
    gem: { type: 'DIAMOND', shape: 'ROUND', carat: 2.2, small: true }, sizes: NECK,
    metals: [Y, W], purities: [585], weight: 5.6, labor: 2_600_000,
    text: [
      'Zanjir bo‘ylab oralatib terilgan brilliantlar. Yakka ham, kulon ustidan ham taqiladi.',
      'Бриллианты, расставленные по всей цепочке. Носите отдельно или вместе с подвеской.',
      'Diamonds spaced along the whole chain. Wear it alone or layered over a pendant.',
    ],
  },
  {
    slug: 'aurelia-arqon-zanjir', sku: 'RL-NK102', name: ['Aurelia Arqon zanjir', 'Цепь Aurelia Жгут', 'Aurelia Rope Chain'],
    collection: 'aurelia', gender: 'UNISEX', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 3.4, chain: 'ROPE' }, sizes: [450, 500, 550, 600],
    metals: [Y, W, R], purities: [585, 750], weight: 13.2, labor: 2_000_000, bestseller: true, isNew: true,
    text: [
      'Eshma arqon zanjir. Kulon bilan ham, yakka ham taqish mumkin.',
      'Цепь плетения жгут. Можно носить с подвеской или отдельно.',
      'A rope chain that works with a pendant or on its own.',
    ],
  },
  {
    slug: 'imperial-panser-zanjir', sku: 'RL-NK302', name: ['Imperial Panser zanjir', 'Цепь Imperial Панцирь', 'Imperial Curb Chain'],
    collection: 'imperial', gender: 'MEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 6.5, chain: 'CURB' }, sizes: NECK_MEN,
    metals: [Y, W], purities: [585], weight: 36, labor: 4_200_000, isNew: true,
    text: [
      'Erkaklar uchun zich panser zanjir. Imperial bilaguzugi bilan bir xil to‘qima.',
      'Плотная мужская цепь панцирного плетения. То же плетение, что у браслета Imperial.',
      'A dense curb chain for men in the same weave as the Imperial bracelet.',
    ],
  },
  {
    slug: 'lumiere-ilon-zanjir', sku: 'RL-NK803', name: ['Lumière Ilon zanjir', 'Цепь Lumière Снейк', 'Lumière Snake Chain'],
    collection: 'lumiere', gender: 'WOMEN', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 3, chain: 'SNAKE' }, sizes: NECK,
    metals: [Y, R, W], purities: [585], weight: 9.4, labor: 1_700_000, discount: 10,
    text: [
      'Zich halqachalardan yig‘ilgan silliq zanjir bo‘yinda suyuq oltindek oqadi.',
      'Гладкая цепь из плотных колец струится по шее, как жидкое золото.',
      'A smooth chain of tightly fitted rings that flows around the neck like liquid gold.',
    ],
  },
  {
    slug: 'eternity-figaro-zanjir', sku: 'RL-NK502', name: ['Eternity Figaro zanjir', 'Цепь Eternity Фигаро', 'Eternity Figaro Chain'],
    collection: 'eternity', gender: 'UNISEX', categories: ['zanjir-kulon'],
    jewel: { kind: 'NECKLACE', width: 4.6, chain: 'FIGARO' }, sizes: [450, 500, 550, 600],
    metals: [Y, W], purities: [585], weight: 15.8, labor: 2_200_000,
    text: [
      'Uchta qisqa va bitta uzun halqa navbatma-navbat keladigan klassik figaro to‘qimasi.',
      'Классическое плетение фигаро: три коротких звена и одно длинное.',
      'The classic figaro weave, three short links followed by one long.',
    ],
  },
];

export const jewels: SeedProduct[] = [...bracelets, ...necklaces];
