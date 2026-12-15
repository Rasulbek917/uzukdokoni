'use client';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { lazy, Suspense, useCallback, useRef, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import type { RigHandle, StageHandle } from './orbit-rig';
import { Guard, hasWebGL, stageKeys, StageLoader, StageToolbar } from './stage';

const FramePlayer = lazy(() => import('./frame-player'));
const GlbCanvas = lazy(() => import('./glb-canvas'));

export interface ViewerMedia {
  name: string;
  frames: string[];
  model: string | null;
}
type Mode = 'frames' | 'model';

export default function Viewer({ media, open, onClose }: { media: ViewerMedia; open: boolean; onClose: () => void }) {
  const t = useTranslations('viewer');
  return (
    <Dialog open={open} onClose={onClose} side="full" title={`${t('title')}: ${media.name}`} bare>
      <Body media={media} onClose={onClose} />
    </Dialog>
  );
}

function Body({ media, onClose }: { media: ViewerMedia; onClose: () => void }) {
  const nav = useTranslations('nav');
  const product = useTranslations('product');
  const modes: Mode[] = [...(media.frames.length ? (['frames'] as const) : []), ...(media.model && hasWebGL() ? (['model'] as const) : [])];
  const [mode, setMode] = useState<Mode | undefined>(modes[0]);
  const frame = useRef<HTMLDivElement>(null);
  return (
    <div ref={frame} className="relative h-full bg-cream">
      {mode ? <Stage key={mode} mode={mode} media={media} frame={frame} /> : <Failed />}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-3 md:p-5">
        <div className="pointer-events-auto">
          <p className="px-2 pt-1 font-display text-2xl">{media.name}</p>
          {modes.length > 1 && (
            <div role="group" className="mt-2 flex gap-2 px-2">
              {modes.map((item) => <button key={item} type="button" aria-pressed={item === mode} onClick={() => setMode(item)} className="choice">{product(item === 'frames' ? 'view360' : 'view3d')}</button>)}
            </div>
          )}
        </div>
        <button type="button" onClick={onClose} aria-label={nav('close')} className="icon-btn pointer-events-auto bg-white"><X size={22} strokeWidth={1.4} /></button>
      </div>
    </div>
  );
}

const Failed = () => {
  const t = useTranslations('viewer');
  return <p role="alert" className="absolute inset-0 grid place-items-center p-8 text-center">{t('error')}</p>;
};

function Stage({ mode, media, frame }: { mode: Mode; media: ViewerMedia; frame: React.RefObject<HTMLDivElement | null> }) {
  const t = useTranslations('viewer');
  const handle = useRef<StageHandle & Partial<RigHandle>>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [spin, setSpin] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const onReady = useCallback(() => setReady(true), []);
  const onFail = useCallback(() => setFailed(true), []);
  const onGrab = useCallback(() => setSpin(false), []);
  if (failed) return <Failed />;
  const shared = { spin: spin && ready, onProgress: setProgress, onReady, onFail, onGrab };
  return (
    <>
      <div tabIndex={0} role="application" aria-label={t('label')} onKeyDown={(event) => stageKeys(event, handle.current, onGrab)} className="absolute inset-x-0 top-0 bottom-20 focus-visible:-outline-offset-4">
        <Guard onFail={onFail}>
          <Suspense>
            {mode === 'frames'
              ? <FramePlayer {...shared} handle={handle} frames={media.frames} />
              : <GlbCanvas {...shared} handle={handle as React.RefObject<RigHandle | null>} url={media.model!} />}
          </Suspense>
        </Guard>
      </div>
      {!ready && <StageLoader progress={progress} />}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-2.5 pb-[env(safe-area-inset-bottom)]">
        {ready && <p className="text-[0.8125rem] text-muted">{t('hint')}</p>}
        <StageToolbar stage={handle} frame={frame} spin={spin} onSpin={setSpin} className="pointer-events-auto" />
      </div>
    </>
  );
}
