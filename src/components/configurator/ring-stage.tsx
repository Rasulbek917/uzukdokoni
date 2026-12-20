'use client';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Guard, hasWebGL, stageKeys, StageToolbar } from '@/components/viewer/stage';
import { cn } from '@/lib/cn';
import type { RingLook } from '@/lib/ring-look';
import type { RingView } from '@/three/ring-stage';
import type { RingCanvasHandle } from './ring-canvas';

const RingCanvas = lazy(() => import('./ring-canvas'));

interface Props {
  look: RingLook;
  glb: string | null;
  poster: string | null;
  view: RingView;
  onView: (view: RingView) => void;
  handle: RefObject<RingCanvasHandle | null>;
  className?: string;
  placing?: boolean;
  onPlace?: (angle: number, offset: number) => void;
  onPick?: (index: number) => void;
}

export function RingStage({ look, glb, poster, view, onView, handle, className, placing, onPlace, onPick }: Props) {
  const t = useTranslations('custom');
  const v = useTranslations('viewer');
  const frame = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const [spin, setSpin] = useState(false);
  const onReady = useCallback(() => setState('ready'), []);
  const onFail = useCallback(() => setState('failed'), []);
  const onGrab = useCallback(() => setSpin(false), []);
  useEffect(() => {
    // Sahifa matni va narx avval chiziladi, 3D undan keyin yuklanadi
    const id = requestAnimationFrame(() => setState(hasWebGL() ? 'loading' : 'failed'));
    return () => cancelAnimationFrame(id);
  }, []);
  const views: [RingView, string][] = [['side', t('viewWhole')], ...(look.stone ? [['stone', t('viewStone')] as [RingView, string]] : []), ['band', t('viewSide')], ...(look.engraving ? [['inner', t('viewInner')] as [RingView, string]] : [])];
  return (
    <div ref={frame} className={cn('relative overflow-hidden bg-cream', className)}>
      {state !== 'ready' && (
        <div className="absolute inset-0 grid place-items-center p-8">
          {poster && <Image src={poster} alt="" fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-contain p-[8%]" />}
          <p role="status" className="absolute inset-x-6 bottom-20 text-center text-sm text-muted">{state === 'failed' ? t('failed') : state === 'loading' ? t('loading') : null}</p>
        </div>
      )}
      {(state === 'loading' || state === 'ready') && (
        <div tabIndex={0} role="application" aria-label={v('label')} onKeyDown={(event) => stageKeys(event, handle.current, onGrab)} className={cn('absolute inset-x-0 top-11 bottom-14 transition-opacity', placing && 'cursor-crosshair', ' duration-500 focus-visible:-outline-offset-4 lg:top-0', state !== 'ready' && 'opacity-0')}>
          <Guard onFail={onFail}>
            <Suspense><RingCanvas look={look} glb={glb} view={view} spin={spin && state === 'ready'} handle={handle} onReady={onReady} onFail={onFail} onGrab={onGrab} placing={placing} onPlace={onPlace} onPick={onPick} /></Suspense>
          </Guard>
        </div>
      )}
      <div role="group" aria-label={v('title')} className="absolute inset-x-0 top-0 flex gap-1 overflow-x-auto p-2 no-scrollbar md:p-4">
        {views.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => { setSpin(false); onView(id); }} className={cn('min-h-11 shrink-0 px-3 text-[0.8125rem] transition-colors duration-200', view === id ? 'font-semibold text-ink' : 'text-muted hover:text-ink')}>
            <span className={cn('border-b pb-1', view === id ? 'border-gold-dark' : 'border-transparent')}>{label}</span>
          </button>
        ))}
      </div>
      {placing && state === 'ready' && (
        <p role="status" className="pointer-events-none absolute inset-x-4 bottom-16 text-center text-[0.8125rem] font-semibold text-gold-dark md:bottom-20">{t('placeHint')}</p>
      )}
      {state === 'ready' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-2 flex items-center justify-center gap-4 md:bottom-4">
          <StageToolbar stage={handle} frame={frame} spin={spin} onSpin={setSpin} className="pointer-events-auto" />
        </div>
      )}
    </div>
  );
}
