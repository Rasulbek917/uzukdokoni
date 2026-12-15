'use client';
import { AnimatePresence, motion } from 'motion/react';
import { Check, CircleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { EASE } from '@/lib/motion';
import { useUi } from '@/store/shop';

/** Ochiq <dialog> ustida ham ko'rinishi uchun popover qatlamida turadi. */
export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismiss);
  const ref = useRef<HTMLDivElement>(null);
  const last = toasts.at(-1)?.id;
  useEffect(() => {
    const element = ref.current;
    if (!element || last === undefined) return;
    if (element.matches(':popover-open')) element.hidePopover();
    element.showPopover();
  }, [last]);
  return (
    <div
      ref={ref}
      role="status"
      aria-live="polite"
      popover="manual"
      className="pointer-events-none fixed inset-x-0 top-auto bottom-20 m-0 w-full max-w-none flex-col items-center gap-2 overflow-visible bg-transparent px-4 open:flex lg:bottom-8"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.button
            key={toast.id}
            layout
            type="button"
            onClick={() => dismiss(toast.id)}
            className="pointer-events-auto flex max-w-md items-center gap-3 bg-ink px-5 py-3.5 text-left text-sm text-white"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            {toast.tone === 'ok' ? <Check size={17} className="shrink-0 text-champagne" /> : <CircleAlert size={17} className="shrink-0 text-champagne" />}
            {toast.text}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
