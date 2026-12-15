import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ROYAL LUXURY', short_name: 'ROYAL LUXURY', description: '585 va 750 probali oltin uzuklar', lang: 'uz',
    start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
