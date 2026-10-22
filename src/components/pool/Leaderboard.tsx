import { Crown } from 'lucide-react';
import type { PoolView, PositionView } from '@/lib/furnoTypes';
import { explorerAccount, formatAmount, shortAddr } from '@/lib/format';
import { cn } from '@/lib/utils';

interface LeaderboardProps {
  pool: PoolView;
  positions: PositionView[] | undefined;
  loading: boolean;
  me?: string | null;
}

const MEDAL = ['bg-secondary', 'bg-accent', 'bg-primary/25'];

export const Leaderboard = ({ pool, positions, loading, me }: LeaderboardProps) => {
  const ranked = [...(positions ?? [])].sort((a, b) => (b.totalBurned > a.totalBurned ? 1 : b.totalBurned < a.totalBurned ? -1 : 0));

  return (
    <div className="pop-card overflow-hidden">
      <div className="flex items-center justify-between border-b-2 border-ink px-5 py-4">
        <h3 className="flex items-center gap-2 text-xl font-extrabold">
          <Crown className="h-5 w-5" /> Top burners
        </h3>
        <span className="text-sm text-muted-foreground">
          <span className="num">{ranked.length}</span> burners
        </span>
      </div>

      {loading && !positions ? (
        <div className="flex flex-col gap-2 p-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : ranked.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">Nobody has burned yet. First flame gets the crown.</p>
      ) : (
        <ol className="max-h-[480px] divide-y-2 divide-dashed divide-hairline overflow-y-auto">
          {ranked.slice(0, 50).map((p, i) => {
            const isMe = me === p.user;
            return (
              <li key={p.address} className={cn('flex items-center gap-4 px-5 py-3', isMe && 'bg-secondary/40')}>
                <span
                  className={cn(
                    'num grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink text-sm font-bold',
                    MEDAL[i] ?? 'bg-card',
                  )}
                >
                  {i + 1}
                </span>
                <a
                  href={explorerAccount(p.user)}
                  target="_blank"
                  rel="noreferrer"
                  className="num flex-1 truncate text-sm hover:text-primary"
                >
                  {shortAddr(p.user, 5)} {isMe && <span className="font-body font-bold">(you)</span>}
                </a>
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  <span className="num">{p.burnCount}</span> burns
                </span>
                <span className="num text-right font-bold">
                  {formatAmount(p.totalBurned, pool.decimals)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};
