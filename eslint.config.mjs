import next from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const config = [
  ...next,
  ...typescript,
  { ignores: ['.next/**', 'node_modules/**', 'src/generated/**', 'public/**', '.local/**', 'playwright-report/**', 'test-results/**', 'next-env.d.ts'] },
  // Vitrina va panelning ildiz sahifalari alohida: ular orasida to'liq sahifa yuklanadi
  { files: ['src/components/account/account-nav.tsx', 'src/components/admin/**'], rules: { '@next/next/no-html-link-for-pages': 'off', '@next/next/no-location-assign-relative-destination': 'off' } },
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }] } },
];
export default config;
