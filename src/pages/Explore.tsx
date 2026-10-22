import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Search } from 'lucide-react';
import { usePools } from '@/hooks/useFurno';
import { poolStatus } from '@/lib/format';
import type { PoolStatus } from '@/lib/furnoTypes';
import { PageHeading } from '@/components/PageHeading';
import { PoolCard, PoolCardSkeleton } from '@/components/PoolCard';
import { EmptyState } from '@/components/EmptyState';
import { furnoButton } from '@/components/FurnoButton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

type Filter = 'all' | PoolStatus;
type Sort = 'newest' | 'reward' | 'burns' | 'burners';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'live', label: 'Burning' },
  { id: 'upcoming', label: 'Soon' },
  { id: 'ended', label: 'Ended' },
];

const Explore = () => {
  const { data, loading, error, refresh } = usePools();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('newest');

  const pools = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data ?? [])
      .filter((p) => {
        if (filter === 'all') return true;
        const s = poolStatus(p);
        if (filter === 'ended') return s === 'ended' || s === 'closed' || s === 'depleted';
        return s === filter;
      })
      .filter(
        (p) =>
          !term ||
          p.name.toLowerCase().includes(term) ||
          p.symbol.toLowerCase().includes(term) ||
          p.mint.toLowerCase() === term ||
          p.mint.toLowerCase().startsWith(term) ||
          p.address.toLowerCase() === term,
      )
      .sort((a, b) => {
        if (sort === 'reward') return b.rewardBps - a.rewardBps;
        if (sort === 'burns') return b.burnCount - a.burnCount;
        if (sort === 'burners') return b.participants - a.participants;
        return b.createdAt - a.createdAt;
      });
  }, [data, q, filter, sort]);

  return (
    <div className="container">
      <PageHeading
        eyebrow="Explore"
        title={
          <>
            Find your <span className="fire-text">furnace</span>
          </>
        }
        sub="Search by token name, ticker or paste the mint address your dev shared."
      />

      <div className="mb-10 flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, $TICKER or mint address…"
            className="h-12 w-full rounded-full border-2 border-ink bg-card pl-12 pr-4 text-base shadow-pop-sm outline-none placeholder:text-muted-foreground focus:ring-4 focus:ring-ring/25"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border-2 border-ink bg-card p-1 shadow-pop-sm">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={cn(
                  'rounded-full px-4 py-1.5 text-sm font-bold transition-colors',
                  filter === f.id ? 'bg-ink text-background' : 'hover:bg-muted',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
            <SelectTrigger className="h-11 w-[170px] rounded-full border-2 border-ink bg-card font-medium shadow-pop-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-2 border-ink">
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="reward">Highest reward</SelectItem>
              <SelectItem value="burns">Most burns</SelectItem>
              <SelectItem value="burners">Most burners</SelectItem>
            </SelectContent>
          </Select>
          <button
            onClick={refresh}
            className="grid h-11 w-11 place-items-center rounded-full border-2 border-ink bg-card shadow-pop-sm hover:bg-muted"
            aria-label="Refresh"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {error && !data ? (
        <EmptyState title="Couldn't reach the furnace" body={error} />
      ) : loading && !data ? (
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <PoolCardSkeleton key={i} />
          ))}
        </div>
      ) : pools.length ? (
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {pools.map((p) => (
            <PoolCard key={p.address} pool={p} />
          ))}
        </div>
      ) : (
        <EmptyState
          title={q ? 'No pools match that' : 'No pools yet'}
          body={q ? 'Double-check the mint address with your dev, or try another filter.' : 'Be the first dev to light one up.'}
          action={
            <Link to="/create" className={furnoButton()}>
              Create a pool
            </Link>
          }
        />
      )}
    </div>
  );
};

export default Explore;
