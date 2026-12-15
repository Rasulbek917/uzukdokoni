'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useUi } from '@/store/shop';

const Body = dynamic(() => import('./quick-view'), { ssr: false });

/** Oyna kodi birinchi marta ochilgandagina yuklanadi. */
export function QuickView() {
  const slug = useUi((s) => s.quickView);
  const [used, setUsed] = useState(false);
  if (slug && !used) setUsed(true);
  return used ? <Body slug={slug} /> : null;
}
