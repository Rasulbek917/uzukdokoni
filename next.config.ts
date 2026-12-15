import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const media = process.env.S3_PUBLIC_URL ? new URL(process.env.S3_PUBLIC_URL) : null;
const cdn = media ? ` ${media.origin}` : '';
const dev = process.env.NODE_ENV !== 'production';

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${cdn} https://*.googleusercontent.com`,
  `media-src 'self' blob:${cdn}`,
  "font-src 'self' data:",
  `connect-src 'self' data: blob:${cdn}${dev ? ' ws:' : ''}`,
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://my.click.uz https://checkout.paycom.uz https://test.paycom.uz https://accounts.google.com",
  "object-src 'none'",
].join('; ');

const config: NextConfig = {
  // Ishlab turgan sayt yonida tekshiruv build'i: NEXT_DIST_DIR=.local/build-check npm run build
  distDir: process.env.NEXT_DIST_DIR || '.next',
  agentRules: false,
  poweredByHeader: false,
  serverExternalPackages: ['sharp', 'exceljs', 'ioredis', 'qrcode'],
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [360, 420, 640, 828, 1080, 1440, 1920, 2560],
    imageSizes: [96, 160, 240, 320],
    qualities: [75, 88],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: media ? [{ protocol: 'https', hostname: media.hostname }] : [],
    localPatterns: [{ pathname: '/media/**' }, { pathname: '/api/uploads/**' }],
  },
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ...(dev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
      ],
    },
    { source: '/media/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' }] },
  ],
};

export default createNextIntlPlugin('./src/i18n/request.ts')(config);
