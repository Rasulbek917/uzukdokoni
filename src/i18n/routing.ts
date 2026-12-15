import { createNavigation } from 'next-intl/navigation';
import { defineRouting } from 'next-intl/routing';
import { LOCALES } from '@/lib/locale';

export const routing = defineRouting({ locales: LOCALES, defaultLocale: 'uz', localePrefix: 'as-needed', localeDetection: false });
export const { Link, usePathname, useRouter, redirect, getPathname } = createNavigation(routing);
