import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import type { PoolView } from '@/lib/furnoTypes';
import { bpsToPercent, formatAmount, poolStatus, poolUsedPct, relativeTime, nowSec } from '@/lib/format';
import { StatusBadge } from './StatusBadge';
import { TokenAvatar } from './TokenAvatar';
import { cn } from '@/lib/utils';

interface PoolCardProps {
  pool: PoolView;
  preview?: boolean;
}

export const PoolCard = ({ pool, preview }: PoolCardProps) => {
  const status = poolStatus(pool);
  const used = poolUsedPct(pool);
  const now = nowSec();

  const timing =
    status === 'upcoming'
      ? `Starts ${relativeTime(pool.startTime, now)}`
      : pool.endTime > 0 && status === 'live'
        ? `Ends ${relativeTime(pool.endTime, now)}`
        : status === 'live'
          ? 'No end date'
          : status === 'ended'
            ? `Ended ${relativeTime(pool.endTime, now)}`
            : '';

  const body = (
    <article className={cn('pop-card relative flex h-full flex-col gap-5 p-5', !preview && 'pop-hover')}>
      {/* reward sticker */}
      <div className="absolute -right-3 -top-4 rotate-6 rounded-xl border-2 border-ink bg-primary px-3 py-1.5 text-primary-foreground shadow-pop-sm">
        <div className="text-[10px] font-bold uppercase tracking-wider opacity-90">claim back</div>
        <div className="num text-xl font-bold leading-none">{bpsToPercent(pool.rewardBps)}</div>
      </div>

      <div className="flex items-center gap-3 pr-16">
        <TokenAvatar imageUri={pool.imageUri} symbol={pool.symbol} />
        <div className="min-w-0">
          <h3 className="truncate text-xl font-extrabold leading-tight">{pool.name || 'Untitled pool'}</h3>
          <p className="num text-sm text-muted-foreground">${pool.symbol || '???'}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border-2 border-dashed border-hairline p-3">
          <div className="text-xs text-muted-foreground">Burned</div>
          <div className="num text-lg font-bold">{formatAmount(pool.totalBurned, pool.decimals)}</div>
        </div>
        <div className="rounded-xl border-2 border-dashed border-hairline p-3">
          <div className="text-xs text-muted-foreground">Rewards left</div>
          <div className="num text-lg font-bold">{formatAmount(pool.rewardAvailable, pool.decimals)}</div>
        </div>
      </div>

      {pool.rewardBps > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span>Reward pool used</span>
            <span className="num">{used.toFixed(1)}%</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-muted">
            <div className="fire-fill h-full transition-[width] duration-700" style={{ width: `${used}%` }} />
          </div>
        </div>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 border-t-2 border-dashed border-hairline pt-4 text-sm">
        <StatusBadge status={status} />
        <div className="flex items-center gap-3 text-muted-foreground">
          {timing && <span>{timing}</span>}
          <span className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            <span className="num">{pool.participants}</span>
          </span>
        </div>
      </div>
    </article>
  );

  if (preview) return body;
  return (
    <Link to={`/pool/${pool.address}`} className="block h-full">
      {body}
    </Link>
  );
};

export const PoolCardSkeleton = () => (
  <div className="pop-card flex h-[290px] animate-pulse flex-col gap-4 p-5">
    <div className="flex items-center gap-3">
      <div className="h-12 w-12 rounded-full bg-muted" />
      <div className="flex flex-col gap-2">
        <div className="h-4 w-32 rounded bg-muted" />
        <div className="h-3 w-16 rounded bg-muted" />
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <div className="h-16 rounded-xl bg-muted" />
      <div className="h-16 rounded-xl bg-muted" />
    </div>
    <div className="h-3 rounded-full bg-muted" />
  </div>
);
