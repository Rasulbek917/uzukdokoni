'use client';
import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';
import { Toasts } from '@/components/layout/toasts';

export function AdminProviders({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}<Toasts /></MotionConfig>;
}
