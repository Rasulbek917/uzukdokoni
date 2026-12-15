import { randomBytes } from 'node:crypto';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { identitySchema, maskIdentity, pinflMatches } from '@/lib/identity';
import { openIdentity, sealIdentity } from '@/server/identity';

vi.mock('@/server/db', () => ({ db: {} }));

const data = { fullName: 'Sinovov Sinov Sinovich', birthDate: '1990-05-17', document: 'ZZ0000123', pinfl: '31705900000007', issuedAt: '2020-01-10' };

describe('pasport ma’lumoti', () => {
  beforeAll(() => vi.stubEnv('PII_KEY', randomBytes(32).toString('base64')));

  it('shifrlanadi va faqat egasining id’si bilan ochiladi', () => {
    const sealed = sealIdentity('a', data);
    expect(sealed).not.toContain('Sinovov');
    expect(sealed).not.toBe(sealIdentity('a', data));
    expect(openIdentity('a', sealed)).toEqual(data);
    expect(openIdentity('b', sealed)).toBeNull();
    expect(openIdentity('a', `${sealed.slice(0, -6)}AAAA==`)).toBeNull();
  });

  it('kalit bo‘lmasa saqlamaydi', () => {
    vi.stubEnv('PII_KEY', '');
    expect(() => sealIdentity('a', data)).toThrow();
    vi.stubEnv('PII_KEY', randomBytes(32).toString('base64'));
  });

  it('yopiq ko‘rinishda to‘liq raqam yo‘q', () => {
    const masked = JSON.stringify(maskIdentity(data));
    expect(masked).not.toContain('0000123');
    expect(masked).not.toContain(data.pinfl);
  });

  it('kiritilgan qiymatni tozalaydi va tekshiradi', () => {
    const parsed = identitySchema.safeParse({ ...data, document: 'zz 000-0123', consent: true });
    expect(parsed.success && parsed.data.document).toBe('ZZ0000123');
    expect(identitySchema.safeParse({ ...data, consent: false }).success).toBe(false);
    expect(identitySchema.safeParse({ ...data, birthDate: '1990-05-18', consent: true }).success).toBe(false);
    expect(pinflMatches(data.pinfl, data.birthDate)).toBe(true);
  });
});
