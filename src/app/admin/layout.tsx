import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { fontVariables } from '@/app/fonts';
import '@/app/globals.css';
import { AdminProviders } from '@/components/admin/providers';
import { ADMIN_ERRORS } from '@/lib/admin-labels';
import uz from '@/messages/uz.json';

export const metadata: Metadata = { title: { default: 'Boshqaruv', template: '%s | Boshqaruv' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#ece4d7', width: 'device-width', initialScale: 1 };
export const dynamic = 'force-dynamic';

export default function AdminRoot({ children }: { children: ReactNode }) {
  return (
    <html lang="uz" className={fontVariables}>
      <body className="admin">
        <NextIntlClientProvider locale="uz" timeZone="Asia/Tashkent" messages={{ nav: uz.nav, credentials: uz.credentials, errors: { ...uz.errors, ...ADMIN_ERRORS } }}>
          <AdminProviders>{children}</AdminProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
