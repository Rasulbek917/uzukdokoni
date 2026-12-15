import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.BASE_URL ?? 'http://localhost:3000';

/* Oqimlar ishlab chiqish serveriga qarshi yuradi: SMS kodi faqat shu yerda sahifada ko'rinadi. */
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: [['list']],
  use: { baseURL, channel: 'chrome', locale: 'uz-UZ', trace: 'retain-on-failure', navigationTimeout: 120_000, actionTimeout: 20_000 },
  projects: [
    { name: 'kompyuter', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1440, height: 900 } }, testIgnore: /mobile/ },
    { name: 'telefon', use: { ...devices['Pixel 7'], channel: 'chrome' }, testMatch: /mobile/ },
  ],
  webServer: { command: 'npm run dev', url: baseURL, reuseExistingServer: true, timeout: 180_000 },
});
