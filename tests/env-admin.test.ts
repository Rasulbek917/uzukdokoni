import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ row: null as { value: unknown } | null, admin: { email: 'boss@test.uz', password: 'birinchi-parol' } }));
vi.mock('@/server/db', () => ({ db: { siteSettings: { findUnique: async () => store.row, upsert: async ({ create }: { create: { value: unknown } }) => void (store.row = { value: create.value }) } } }));
vi.mock('@/server/env', () => ({ env: { get admin() { return store.admin; } } }));
const { isEnvAdmin, retireEnvAdmin } = await import('@/server/env-admin');

describe('muhitdagi admin paroli', () => {
  beforeEach(() => { store.row = null; store.admin = { email: 'boss@test.uz', password: 'birinchi-parol' }; });

  it('almashtirilmaguncha ishlaydi', async () => {
    expect(await isEnvAdmin('boss@test.uz', 'birinchi-parol')).toBe(true);
    expect(await isEnvAdmin('boss@test.uz', 'boshqa')).toBe(false);
    expect(await isEnvAdmin('begona@test.uz', 'birinchi-parol')).toBe(false);
  });
  it('panelda almashtirilgach eski parol yopiladi, Vercel’dagi yangi qiymat tiklaydi', async () => {
    await retireEnvAdmin('boss@test.uz');
    expect(await isEnvAdmin('boss@test.uz', 'birinchi-parol')).toBe(false);
    store.admin.password = 'tiklash-paroli';
    expect(await isEnvAdmin('boss@test.uz', 'tiklash-paroli')).toBe(true);
  });
  it('boshqa xodimning almashtirishi unga tegmaydi', async () => {
    await retireEnvAdmin('xodim@test.uz');
    expect(await isEnvAdmin('boss@test.uz', 'birinchi-parol')).toBe(true);
  });
});
