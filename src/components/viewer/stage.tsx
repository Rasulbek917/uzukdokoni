'use client';
import { Maximize, Minimize, Minus, Plus, RotateCcw, Rotate3d } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Component, useEffect, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { cn } from '@/lib/cn';
import type { StageHandle } from './orbit-rig';

/** WebGL yoki kod yiqilsa, sahifa emas, faqat shu joy almashadi. */
export class Guard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onFail();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export const hasWebGL = () => {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
};

/** Strelkalar aylantiradi, + va − kattalashtiradi, 0 boshlang'ich holatga qaytaradi. */
export const stageKeys = (event: KeyboardEvent, stage: StageHandle | null, onGrab: () => void) => {
  if (event.target !== event.currentTarget) return;
  const actions: Record<string, () => void> = {
    ArrowLeft: () => stage?.rotate(-0.35, 0), ArrowRight: () => stage?.rotate(0.35, 0), ArrowUp: () => stage?.rotate(0, 0.25), ArrowDown: () => stage?.rotate(0, -0.25),
    '+': () => stage?.zoom(0.8), '=': () => stage?.zoom(0.8), '-': () => stage?.zoom(1.25), '0': () => stage?.reset(),
  };
  const action = actions[event.key];
  if (!action) return;
  event.preventDefault();
  onGrab();
  action();
};

interface ToolbarProps {
  stage: RefObject<StageHandle | null>;
  frame: RefObject<HTMLElement | null>;
  spin: boolean;
  onSpin: (spin: boolean) => void;
  className?: string;
}

export function StageToolbar({ stage, frame, spin, onSpin, className }: ToolbarProps) {
  const t = useTranslations('viewer');
  const [full, setFull] = useState(false);
  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement !== null && document.fullscreenElement === frame.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, [frame]);
  const toggleFull = () => void (document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen?.())?.catch(() => undefined);
  const buttons = [
    { label: t('zoomOut'), icon: Minus, act: () => stage.current?.zoom(1.25) },
    { label: t('zoomIn'), icon: Plus, act: () => stage.current?.zoom(0.8) },
    { label: t('autoRotate'), icon: Rotate3d, act: () => onSpin(!spin), pressed: spin },
    { label: t('reset'), icon: RotateCcw, act: () => { onSpin(false); stage.current?.reset(); } },
  ];
  return (
    <div role="toolbar" aria-label={t('title')} className={cn('flex bg-white', className)}>
      {buttons.map(({ label, icon: Icon, act, pressed }) => (
        <button key={label} type="button" onClick={act} aria-label={label} title={label} aria-pressed={pressed} className={cn('icon-btn', pressed && 'text-gold-dark')}><Icon size={18} strokeWidth={1.5} /></button>
      ))}
      <button type="button" onClick={toggleFull} aria-label={t(full ? 'exitFullscreen' : 'fullscreen')} title={t(full ? 'exitFullscreen' : 'fullscreen')} className="icon-btn">
        {full ? <Minimize size={18} strokeWidth={1.5} /> : <Maximize size={18} strokeWidth={1.5} />}
      </button>
    </div>
  );
}

export function StageLoader({ progress }: { progress: number }) {
  const t = useTranslations('viewer');
  const value = Math.round(progress * 100);
  return (
    <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={t('title')} className="pointer-events-none absolute inset-x-0 bottom-20 mx-auto w-48 text-center">
      <p className="mb-2 text-sm tabular-nums">{t('loading', { value })}</p>
      <span className="block h-0.5 overflow-hidden bg-line-strong"><span className="block h-full origin-left bg-gold-dark transition-transform duration-200" style={{ transform: `scaleX(${progress})` }} /></span>
    </div>
  );
}
