import { cn } from '@/lib/cn';

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-baseline gap-[0.34em] font-display leading-none font-medium tracking-[0.16em] whitespace-nowrap uppercase', className)}>
      <span>Royal</span>
      <span className="-mr-[0.16em] text-gold-dark">Luxury</span>
    </span>
  );
}
