import { cva } from 'class-variance-authority';
import type { PoolStatus } from '@/lib/furnoTypes';
import { cn } from '@/lib/utils';

const badge = cva(
  'inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider',
  {
    variants: {
      status: {
        live: 'bg-secondary text-secondary-foreground',
        upcoming: 'bg-card text-foreground',
        ended: 'bg-accent text-accent-foreground',
        closed: 'bg-ink text-background',
        depleted: 'bg-accent text-muted-foreground',
      },
    },
  },
);

const LABEL: Record<PoolStatus, string> = {
  live: 'Burning',
  upcoming: 'Soon',
  ended: 'Ended',
  closed: 'Closed',
  depleted: 'Rewards out',
};

export const StatusBadge = ({ status, className }: { status: PoolStatus; className?: string }) => (
  <span className={cn(badge({ status }), className)}>
    {status === 'live' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />}
    {LABEL[status]}
  </span>
);
