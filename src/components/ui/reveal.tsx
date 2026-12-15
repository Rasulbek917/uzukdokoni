'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

let observer: IntersectionObserver | null = null;
const watch = () =>
  (observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          (entry.target as HTMLElement).dataset.reveal = 'in';
          observer!.unobserve(entry.target);
        }
    },
    { rootMargin: '0px 0px -6% 0px' },
  ));

/** Ekranga kirganda bir marta, pastdan yumshoq chiqadi. `index` — ketma-ketlik (55 ms). */
export function Reveal({ children, index = 0, className, as: Tag = 'div' }: { children: ReactNode; index?: number; className?: string; as?: 'div' | 'li' | 'section' }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    watch().observe(element);
    return () => observer?.unobserve(element);
  }, []);
  return (
    <Tag ref={ref as never} data-reveal="" className={className} style={{ '--i': Math.min(index, 8) } as CSSProperties}>
      {children}
    </Tag>
  );
}
