'use client';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import type { HomeData } from '@/server/content';

const TIME = 7000;
const SWIPE = 45;

/** Kadrlar bir-biriga erib o'tadigan banner. Foydalanuvchi boshqarsa, avtomatik almashish to'xtaydi. */
export function Hero({ banners }: { banners: HomeData['banners'] }) {
  const t = useTranslations('home');
  const nav = useTranslations('nav');
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hidden, setHidden] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const count = banners.length;
  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);
  const take = (next: number) => {
    setPlaying(false);
    go(next);
  };

  useEffect(() => {
    const onHide = () => setHidden(document.hidden);
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const frame = requestAnimationFrame(() => calm.matches && setPlaying(false));
    document.addEventListener('visibilitychange', onHide);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  if (!count) return null;
  const running = playing && !hidden && count > 1;
  return (
    <section
      aria-roledescription="carousel"
      aria-label="ROYAL LUXURY"
      className={cn('relative touch-pan-y overflow-hidden bg-ivory select-none', !running && 'hero-paused')}
      style={{ '--hero-time': `${TIME}ms` } as CSSProperties}
      onPointerDown={(event) => {
        start.current = { x: event.clientX, y: event.clientY };
        swiped.current = false;
      }}
      onPointerUp={(event) => {
        const from = start.current;
        start.current = null;
        if (!from || count < 2) return;
        const dx = event.clientX - from.x;
        if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(event.clientY - from.y)) return;
        swiped.current = true;
        take(index + (dx < 0 ? 1 : -1));
      }}
      onClickCapture={(event) => {
        if (!swiped.current) return;
        event.preventDefault();
        swiped.current = false;
      }}
      onDragStart={(event) => event.preventDefault()}
    >
      <div className="relative h-[min(74svh,620px)] md:h-[clamp(460px,74vh,860px)]">
        {banners.map((banner, i) => {
          const active = i === index;
          const Title = i === 0 ? 'h1' : 'h2';
          return (
            <div
              key={banner.id}
              role="group"
              aria-roledescription="slide"
              aria-label={t('slide', { n: i + 1 })}
              inert={!active}
              className={cn('absolute inset-0 transition-opacity duration-[900ms] ease-lux', active ? 'hero-active z-10 opacity-100' : 'opacity-0')}
            >
              <div className="absolute inset-x-0 top-0 bottom-[16rem] overflow-hidden md:bottom-0"><div className="hero-image absolute inset-0">
                <Image src={banner.image} alt="" fill priority={i === 0} loading={i === 0 ? undefined : 'lazy'} sizes="100vw" quality={88} className="object-cover object-right max-md:hidden" />
                <Image src={banner.imageMobile} alt="" fill priority={i === 0} loading={i === 0 ? undefined : 'lazy'} sizes="100vw" quality={88} className="object-cover object-[50%_62%] md:hidden" />
              </div></div>
              <div className={cn('shell flex flex-col max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:h-[16rem] max-md:bg-ivory max-md:pt-6 md:relative md:h-full md:justify-center md:pb-10', banner.light && 'md:text-white')}>
                <div className="max-w-[22rem] md:max-w-[min(46vw,40rem)]">
                  <Title className="hero-line text-[clamp(2.125rem,5.4vw,5.25rem)] leading-[1.02]" style={{ '--i': 0 } as CSSProperties}>{banner.title}</Title>
                  <p className="hero-line mt-2.5 max-w-[38ch] text-[0.9375rem] md:mt-6 md:text-lg" style={{ '--i': 1 } as CSSProperties}>{banner.subtitle}</p>
                  {banner.button && (
                    <div className="hero-line mt-5 md:mt-9" style={{ '--i': 2 } as CSSProperties}>
                      <Link href={banner.href} draggable={false} className="btn btn-solid">{banner.button}</Link>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <div className="shell absolute inset-x-0 bottom-3 z-20 flex items-center justify-between md:bottom-6">
          <div className="flex items-center gap-3">
            {banners.map((banner, i) => (
              <button key={banner.id} type="button" onClick={() => take(i)} aria-label={t('slide', { n: i + 1 })} aria-current={i === index} className="group/dot grid h-11 w-9 items-center md:w-16">
                <span className="relative block h-0.5 overflow-hidden bg-ink/20 transition-colors group-hover/dot:bg-ink/40">
                  {i === index && (
                    <span
                      key={`${index}-${playing}`}
                      className={cn('absolute inset-0 bg-ink', playing && 'hero-progress')}
                      onAnimationEnd={() => playing && go(index + 1)}
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
          <div className="-mr-2.5 flex">
            <button type="button" className="icon-btn" onClick={() => setPlaying(!playing)} aria-label={t(playing ? 'pause' : 'play')}>
              {playing ? <Pause size={17} strokeWidth={1.4} /> : <Play size={17} strokeWidth={1.4} />}
            </button>
            <button type="button" className="icon-btn max-md:hidden" onClick={() => take(index - 1)} aria-label={nav('prev')}><ChevronLeft size={22} strokeWidth={1.3} /></button>
            <button type="button" className="icon-btn max-md:hidden" onClick={() => take(index + 1)} aria-label={nav('next')}><ChevronRight size={22} strokeWidth={1.3} /></button>
          </div>
        </div>
      )}
    </section>
  );
}
