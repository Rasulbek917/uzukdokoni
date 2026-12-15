'use client';
import { AnimatePresence, motion, type TargetAndTransition } from 'motion/react';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { EASE } from '@/lib/motion';

type Side = 'right' | 'left' | 'bottom' | 'center' | 'top' | 'full';
const HIDDEN: Record<Side, TargetAndTransition> = {
  right: { x: '100%' }, left: { x: '-100%' }, bottom: { y: '100%' }, top: { y: '-12%', opacity: 0 },
  center: { opacity: 0, scale: 0.96 }, full: { opacity: 0 },
};
const PLACE: Record<Side, string> = {
  right: 'ml-auto h-full w-full max-w-[460px]',
  left: 'mr-auto h-full w-full max-w-[400px]',
  bottom: 'mt-auto w-full max-h-[92dvh]',
  top: 'mb-auto w-full max-h-[100dvh]',
  center: 'm-auto w-[min(100%-2rem,var(--dialog-width,560px))] max-h-[calc(100dvh-2rem)]',
  full: 'h-full w-full',
};

let locks = 0;

interface Props {
  open: boolean;
  onClose: () => void;
  side?: Side;
  title: string;
  /** Sarlavha faqat ekran o'quvchilar uchun */
  bare?: boolean;
  className?: string;
  children: ReactNode;
}

/** Yagona oyna: yon panel, pastki varaq va modal. Brauzerning <dialog> elementi fokusni o'zi ushlab turadi. */
export function Dialog({ open, ...props }: Props) {
  return <AnimatePresence>{open && <Body {...props} />}</AnimatePresence>;
}

function Body({ onClose, side = 'center', title, bare, className, children }: Omit<Props, 'open'>) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useTranslations('nav');
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    locks++;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      locks--;
      if (!locks) document.documentElement.style.overflow = '';
    };
  }, []);
  const shown = side === 'center' || side === 'full' ? { opacity: 1, scale: 1 } : { x: 0, y: 0, opacity: 1 };
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 backdrop:bg-transparent"
    >
      <motion.div
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 bg-ink/35"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
      />
      <div className="pointer-events-none relative flex h-full w-full">
        <motion.div
          className={cn('pointer-events-auto relative flex flex-col overflow-hidden bg-white', PLACE[side], className)}
          initial={HIDDEN[side]}
          animate={shown}
          exit={{ ...HIDDEN[side], transition: { duration: 0.26, ease: [0.4, 0, 0.7, 0.2] } }}
          transition={{ duration: side === 'center' ? 0.32 : 0.42, ease: EASE }}
        >
          {!bare && (
            <header className="flex shrink-0 items-center justify-between border-b border-line py-3 pr-3 pl-5 md:pl-6">
              <h2 className="text-2xl">{title}</h2>
              <button type="button" className="icon-btn" onClick={onClose} aria-label={t('close')}>
                <X size={20} strokeWidth={1.4} />
              </button>
            </header>
          )}
          {children}
        </motion.div>
      </div>
    </dialog>
  );
}
