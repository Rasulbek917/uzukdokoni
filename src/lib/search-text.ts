/** Qidiruv uchun: kichik harf, apostroflarsiz («ko‘k», «ko'k», «kok» bir xil). */
export const normalizeText = (text: string) =>
  text.toLowerCase().replace(/[’‘ʻʼ'`´"]/g, '').replace(/\s+/g, ' ').trim();

export const buildSearchText = (parts: unknown[]): string =>
  normalizeText(
    parts
      .flatMap((part) => (part && typeof part === 'object' ? Object.values(part) : [part]))
      .filter((part) => typeof part === 'string')
      .join(' '),
  );
