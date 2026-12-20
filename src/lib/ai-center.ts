/** AI markazi: brauzer va server uchun umumiy ro'yxatlar. */

export const IMAGE_STYLES = {
  white: {
    label: 'Oq studiya',
    hint: 'Toza oq fon, katalog uchun',
    prompt:
      'Seamless pure white (#ffffff) studio sweep. Large softbox key light from upper left, white bounce cards on both sides, a subtle natural contact shadow directly beneath the piece. Clean high-key look used by premium jewelry e-commerce.',
  },
  ivory: {
    label: 'Fil suyagi fon',
    hint: 'Iliq, nafis brend surati',
    prompt:
      'Warm ivory (#f6f1e7) matte paper backdrop with a gentle gradient. Soft warm window-like key light, delicate champagne-toned highlights, soft natural shadow. Quiet, elegant luxury brand aesthetic.',
  },
  dark: {
    label: 'To‘q premium fon',
    hint: 'Kontrastli, reklama uchun',
    prompt:
      'Deep charcoal to black velvet-textured background. Controlled low-key lighting: one narrow strip light for a crisp specular line along the metal, small spotlight to make the stones sparkle, rich but physically plausible reflections. No glow effects, no lens flares.',
  },
  macro: {
    label: 'Makro surat',
    hint: 'Tosh va metall detallari',
    prompt:
      'True macro jewelry photograph (100mm macro lens look) focused on the most important detail, such as the main stone and its setting. Shallow but realistic depth of field, focus-stacked sharpness on the subject, neutral light grey background.',
  },
  model: {
    label: 'Modelda',
    hint: 'Qo‘lda yoki bo‘yinda',
    prompt:
      'Editorial on-model photograph: the piece is worn naturally by a person (a ring on a finger, a necklace on the neck, earrings on the ear, a bracelet on the wrist), with natural, well-groomed skin with real texture and a neutral manicure. Soft daylight, shallow depth of field, the jewelry is the sharpest point of the image and keeps its real size relative to the body.',
  },
  catalog: {
    label: 'Katalog surati',
    hint: '1:1, markazda, bir xil uslub',
    prompt:
      'Standardized e-commerce catalog photo: the piece centered, filling about 70% of a square frame, three-quarter front angle, very light grey (#f4f4f2) background, even soft lighting, consistent soft shadow. Ready for a product grid.',
  },
} as const;
export type ImageStyle = keyof typeof IMAGE_STYLES;
export const IMAGE_STYLE_KEYS = Object.keys(IMAGE_STYLES) as ImageStyle[];

export const MARKETING_TOOLS = {
  instagram: { label: 'Instagram post', hint: 'Matn va heshteglar' },
  ad: { label: 'Reklama matni', hint: 'Qisqa sotuvchi matn' },
  titles: { label: 'Mahsulot nomlari', hint: 'Nom variantlari' },
  telegram: { label: 'Telegram xabari', hint: 'Kanal uchun e‘lon' },
  campaign: { label: 'Aksiya g‘oyalari', hint: 'Kampaniya rejasi' },
  seasonal: { label: 'Mavsumiy takliflar', hint: 'Bayram va fasllar' },
} as const;
export type MarketingTool = keyof typeof MARKETING_TOOLS;
export const MARKETING_KEYS = Object.keys(MARKETING_TOOLS) as MarketingTool[];

export const INSIGHT_SECTIONS = ['business', 'customers', 'inventory'] as const;
export type InsightSection = (typeof INSIGHT_SECTIONS)[number];

export const AI_KIND_LABEL: Record<string, string> = {
  analyst: 'Tahlilchi chati', description: 'Tavsif', marketing: 'Marketing', insights: 'Biznes tahlili',
  assistant: 'Sayt yordamchisi', ring: 'Uzuk yaratish', image: 'Rasm studiyasi', agent: 'Admin agent',
};
