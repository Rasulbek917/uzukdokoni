import 'server-only';

const get = (name: string) => process.env[name]?.trim() || null;

/** Muhit sozlamalari. Kaliti yo'q xizmat o'chiq yoki sinov rejimida ishlaydi. */
export const env = {
  production: process.env.NODE_ENV === 'production',
  siteUrl: (get('NEXT_PUBLIC_SITE_URL') ?? 'http://localhost:3000').replace(/\/$/, ''),
  redisUrl: get('REDIS_URL'),
  google: get('AUTH_GOOGLE_ID') && get('AUTH_GOOGLE_SECRET') ? true : false,
  telegram: get('TELEGRAM_BOT_TOKEN'),
  // Asosiy admin: shu email va parol bilan kirilsa, bazada SUPER_ADMIN sifatida yaratiladi yoki yangilanadi
  admin:
    get('ADMIN_EMAIL') && (get('ADMIN_PASSWORD')?.length ?? 0) >= 10
      ? { email: get('ADMIN_EMAIL')!.toLowerCase(), password: get('ADMIN_PASSWORD')! }
      : null,
  anthropic: get('ANTHROPIC_API_KEY'),
  gemini: get('GEMINI_API_KEY') ? { key: get('GEMINI_API_KEY')!, model: get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite', imageModel: get('GEMINI_IMAGE_MODEL') ?? 'gemini-3-pro-image', agentModel: get('GEMINI_AGENT_MODEL') ?? 'gemini-3.5-flash' } : null,
  // Cloudflare Workers AI: tekin zaxira rasm modeli (FLUX.2 klein)
  cloudflare: get('CLOUDFLARE_ACCOUNT_ID') && get('CLOUDFLARE_API_TOKEN') ? { accountId: get('CLOUDFLARE_ACCOUNT_ID')!, token: get('CLOUDFLARE_API_TOKEN')! } : null,
  sms: get('SMS_PROVIDER'),
  click:
    get('CLICK_SERVICE_ID') && get('CLICK_MERCHANT_ID') && get('CLICK_SECRET_KEY')
      ? { serviceId: get('CLICK_SERVICE_ID')!, merchantId: get('CLICK_MERCHANT_ID')!, secret: get('CLICK_SECRET_KEY')! }
      : null,
  payme:
    get('PAYME_MERCHANT_ID') && get('PAYME_KEY')
      ? { merchantId: get('PAYME_MERCHANT_ID')!, key: get('PAYME_KEY')!, test: get('PAYME_TEST') === 'true' }
      : null,
  sandboxPayments: process.env.NODE_ENV !== 'production' || get('PAYMENTS_SANDBOX') === 'true',
  s3: get('S3_BUCKET')
    ? {
        bucket: get('S3_BUCKET')!,
        region: get('S3_REGION') ?? 'auto',
        endpoint: get('S3_ENDPOINT') ?? undefined,
        publicUrl: (get('S3_PUBLIC_URL') ?? '').replace(/\/$/, ''),
        credentials: { accessKeyId: get('S3_ACCESS_KEY_ID') ?? '', secretAccessKey: get('S3_SECRET_ACCESS_KEY') ?? '' },
      }
    : null,
};
