'use client';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight, Expand, Play, Rotate3d, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useCallback, useEffect, useState, type PointerEvent } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/cn';

export interface Slide {
  kind: 'image' | 'video';
  url: string;
  alt: string;
  poster?: string | null;
}

function useCarousel(start = 0) {
  const [ref, api] = useEmblaCarousel({ startIndex: start, duration: 24 });
  const [index, setIndex] = useState(start);
  useEffect(() => {
    if (!api) return;
    const select = () => setIndex(api.selectedScrollSnap());
    api.on('select', select);
    return () => void api.off('select', select);
  }, [api]);
  const go = useCallback((to: number) => api?.scrollTo(to), [api]);
  return { ref, api, index, go };
}

const Arrows = ({ prev, next }: { prev: () => void; next: () => void }) => {
  const t = useTranslations('nav');
  return (
    <>
      <button type="button" onClick={prev} aria-label={t('prev')} className="icon-btn absolute top-1/2 left-3 -translate-y-1/2 bg-white max-md:hidden"><ChevronLeft size={22} strokeWidth={1.3} /></button>
      <button type="button" onClick={next} aria-label={t('next')} className="icon-btn absolute top-1/2 right-3 -translate-y-1/2 bg-white max-md:hidden"><ChevronRight size={22} strokeWidth={1.3} /></button>
    </>
  );
};

/** Sichqoncha turgan nuqta kattalashadi. */
const lens = {
  onPointerMove(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--zoom-at', `${((event.clientX - box.left) / box.width) * 100}% ${((event.clientY - box.top) / box.height) * 100}%`);
  },
};

export function Gallery({ slides, onOpen360 }: { slides: Slide[]; onOpen360?: (() => void) | undefined }) {
  const t = useTranslations('product');
  const { ref, index, go } = useCarousel();
  const [full, setFull] = useState<number | null>(null);
  return (
    <div className="flex flex-col-reverse gap-3 lg:flex-row lg:gap-5">
      {slides.length > 1 && (
        <ul className="no-scrollbar flex gap-2 overflow-x-auto max-md:hidden lg:w-20 lg:flex-col">
          {slides.map((slide, i) => (
            <li key={slide.url}>
              <button type="button" onClick={() => go(i)} aria-label={slide.kind === 'video' ? t('video') : t('photo', { n: i + 1 })} aria-current={i === index} className={cn('relative block h-20 w-20 overflow-hidden border bg-cream transition-colors duration-200', i === index ? 'border-ink' : 'border-transparent hover:border-line-strong')}>
                {(slide.kind === 'image' || slide.poster) && <Image src={slide.kind === 'image' ? slide.url : slide.poster!} alt="" fill sizes="96px" className="object-cover" />}
                {slide.kind === 'video' && <Play size={20} className="absolute inset-0 m-auto" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative min-w-0 flex-1 max-md:-mx-5">
        <div ref={ref} className="overflow-hidden bg-cream">
          <ul className="flex touch-pan-y">
            {slides.map((slide, i) => (
              <li key={slide.url} className="min-w-0 shrink-0 basis-full">
                {slide.kind === 'image' ? (
                  <button type="button" onClick={() => setFull(i)} aria-label={`${t('zoom')}: ${slide.alt}`} {...lens} className="group/zoom relative block aspect-square w-full cursor-zoom-in overflow-hidden">
                    <Image src={slide.url} alt={slide.alt} fill priority={i === 0} quality={88} sizes="(min-width: 1520px) 800px, (min-width: 1024px) 55vw, 100vw" className="origin-[var(--zoom-at,50%_50%)] object-cover transition-transform duration-500 ease-lux can-hover:group-hover/zoom:scale-[1.7]" />
                  </button>
                ) : (
                  <video src={slide.url} poster={slide.poster ?? undefined} controls playsInline preload="none" className="aspect-square w-full bg-cream object-cover"><track kind="captions" /></video>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between md:inset-x-4 md:bottom-4">
          {onOpen360 ? (
            <button type="button" onClick={onOpen360} className="pointer-events-auto flex h-11 items-center gap-2.5 bg-white px-4 text-[0.8125rem] font-semibold transition-colors duration-200 hover:bg-ink hover:text-white"><Rotate3d size={19} strokeWidth={1.5} />{t('view360')}</button>
          ) : <span />}
          <button type="button" onClick={() => setFull(index)} aria-label={t('fullscreen')} title={t('fullscreen')} className="icon-btn pointer-events-auto bg-white"><Expand size={18} strokeWidth={1.4} /></button>
        </div>
        {slides.length > 1 && (
          <div aria-hidden className="mt-3 flex justify-center gap-1.5 md:hidden">
            {slides.map((slide, i) => <span key={slide.url} className={cn('h-0.5 w-6 transition-colors duration-300', i === index ? 'bg-ink' : 'bg-line-strong')} />)}
          </div>
        )}
      </div>
      <Dialog open={full !== null} onClose={() => setFull(null)} side="full" title={t('fullscreen')} bare>
        {full !== null && <FullGallery slides={slides.filter((s) => s.kind === 'image')} start={Math.min(full, slides.filter((s) => s.kind === 'image').length - 1)} onClose={() => setFull(null)} />}
      </Dialog>
    </div>
  );
}

function FullGallery({ slides, start, onClose }: { slides: Slide[]; start: number; onClose: () => void }) {
  const nav = useTranslations('nav');
  const { ref, api, index } = useCarousel(start);
  const [zoomed, setZoomed] = useState(false);
  const step = useCallback((by: number) => {
    setZoomed(false);
    if (by > 0) api?.scrollNext();
    else api?.scrollPrev();
  }, [api]);
  useEffect(() => api?.reInit({ watchDrag: !zoomed, startIndex: api.selectedScrollSnap() }), [api, zoomed]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);
  return (
    <div className="relative h-full bg-cream">
      <div ref={ref} className="h-full overflow-hidden">
        <ul className="flex h-full">
          {slides.map((slide, i) => (
            <li key={slide.url} className="min-w-0 shrink-0 basis-full">
              <div
                role="presentation"
                className={cn('relative h-full w-full overflow-auto', zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in')}
                onPointerMove={lens.onPointerMove}
                onClick={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  event.currentTarget.style.setProperty('--zoom-at', `${((event.clientX - box.left) / box.width) * 100}% ${((event.clientY - box.top) / box.height) * 100}%`);
                  setZoomed(!zoomed);
                }}
              >
                <Image src={slide.url} alt={slide.alt} fill quality={88} sizes="100vw" className={cn('origin-[var(--zoom-at,50%_50%)] object-contain transition-transform duration-400 ease-lux', zoomed && i === index && 'scale-[2.4]')} />
              </div>
            </li>
          ))}
        </ul>
      </div>
      {slides.length > 1 && <Arrows prev={() => step(-1)} next={() => step(1)} />}
      <p className="absolute bottom-6 left-1/2 -translate-x-1/2 text-sm text-muted tabular-nums">{index + 1} / {slides.length}</p>
      <button type="button" onClick={onClose} aria-label={nav('close')} className="icon-btn absolute top-3 right-3 bg-white md:top-5 md:right-5"><X size={22} strokeWidth={1.4} /></button>
    </div>
  );
}
