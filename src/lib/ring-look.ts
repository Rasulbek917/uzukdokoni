/** Uzukning ko'rinishini to'liq belgilaydigan tavsif: 3D model, suratlar va GLB shundan yasaladi. */
export const METAL_CODES = ['YELLOW', 'WHITE', 'ROSE'] as const;
export type MetalCode = (typeof METAL_CODES)[number];

export const GEM_CODES = ['DIAMOND', 'EMERALD', 'SAPPHIRE', 'RUBY', 'ZIRCONIA'] as const;
export type GemCode = (typeof GEM_CODES)[number];

export const STONE_SHAPES = ['ROUND', 'OVAL', 'PRINCESS', 'EMERALD', 'HEART', 'PEAR', 'CUSHION'] as const;
export type StoneShape = (typeof STONE_SHAPES)[number];

export const ENGRAVING_FONTS = ['SERIF', 'SANS', 'SCRIPT'] as const;
export type EngravingFont = (typeof ENGRAVING_FONTS)[number];

export interface Engraving {
  text: string;
  font: EngravingFont;
}

/** PLAIN — halqa, SOLITAIRE — changakli tosh, HALO — tosh atrofida mayda toshlar, ETERNITY — aylana bo'ylab toshlar, BEZEL — gardishli tosh */
export const RING_SHAPES = ['PLAIN', 'SOLITAIRE', 'HALO', 'ETERNITY', 'BEZEL'] as const;
export type RingShape = (typeof RING_SHAPES)[number];
export const PATTERNS = ['girih', 'islimi', 'hammered'] as const;
export type Pattern = (typeof PATTERNS)[number];

export interface RingLook {
  shape: RingShape;
  /** Ichki diametr, mm. O'zbekistondagi uzuk o'lchami bilan bir xil. */
  size: number;
  /** Halqa eni, mm */
  width: number;
  metal: MetalCode;
  /** Kombinatsiyalangan oltin: tosh o'rni yoki hoshiyalar boshqa rangda */
  accent?: MetalCode | null;
  stone: { type: GemCode; shape: StoneShape; carat: number } | null;
  pattern?: Pattern | null;
  /** Chetlardagi mayda donador hoshiya */
  milgrain?: boolean;
  /** Yelkalardagi mayda brilliantlar */
  pave?: boolean;
  /** Markaziy tosh yonidagi ikki tosh turi */
  sides?: GemCode | null;
  engraving?: Engraving | null;
  /** Mijoz o'zi joylagan qo'shimcha toshlar. `angle` — halqa bo'ylab (0 = tepa, radian), `offset` — en bo'ylab −1…1 */
  extras?: { type: GemCode; carat: number; angle: number; offset: number }[] | null;
  /** Juftlik to'plami: ikkinchi uzukning farqlari */
  pair?: Partial<Omit<RingLook, 'pair'>> | null;
}
