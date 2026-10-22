import { cn } from '@/lib/utils';

interface FlameMarkProps {
  className?: string;
  animated?: boolean;
}

/** Furno flame glyph — two-tone, ink-outlined, sticker style. */
export const FlameMark = ({ className, animated }: FlameMarkProps) => (
  <svg viewBox="0 0 64 72" className={cn('overflow-visible', className)} aria-hidden>
    <g className={animated ? 'flicker' : undefined}>
      <path
        d="M33 3c2 11 16 16 16 34a17 17 0 0 1-34 0c0-9 6-14 8-20 2 5 4 8 7 9 1-9-1-16 3-23z"
        fill="hsl(var(--primary))"
        stroke="hsl(var(--ink))"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M32 37c1 5 8 7 8 14a8 8 0 0 1-16 0c0-5 3-7 4-10 1 2 2 3 4 3z"
        fill="hsl(var(--secondary))"
        stroke="hsl(var(--ink))"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </g>
  </svg>
);

export const Logo = ({ className }: { className?: string }) => (
  <span className={cn('inline-flex items-center gap-1.5', className)}>
    <FlameMark className="h-8 w-7" />
    <span className="font-display text-2xl font-extrabold tracking-tight">furno</span>
  </span>
);
