import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/seo';

const PRIVATE = ['/account', '/checkout', '/order/', '/pay/', '/login', '/wishlist'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/', ...PRIVATE, ...PRIVATE.flatMap((path) => [`/ru${path}`, `/en${path}`])] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
