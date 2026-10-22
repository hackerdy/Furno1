import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { usePools } from '@/hooks/useFurno';
import { poolStatus } from '@/lib/format';
import { PoolCard, PoolCardSkeleton } from '../PoolCard';
import { furnoButton } from '../FurnoButton';
import { EmptyState } from '../EmptyState';

export const LivePools = () => {
  const { data, loading } = usePools();
  const pools = (data ?? [])
    .filter((p) => ['live', 'upcoming'].includes(poolStatus(p)))
    .sort((a, b) => b.burnCount - a.burnCount)
    .slice(0, 3);

  return (
    <section className="container py-24">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-4xl font-extrabold leading-[1.05] md:text-5xl">Hot furnaces</h2>
        <Link to="/pools" className={furnoButton({ variant: 'ghost', size: 'sm' })}>
          All pools <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      {loading ? (
        <div className="grid gap-8 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <PoolCardSkeleton key={i} />
          ))}
        </div>
      ) : pools.length ? (
        <div className="grid gap-8 md:grid-cols-3">
          {pools.map((p) => (
            <PoolCard key={p.address} pool={p} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="The furnace is cold"
          body="No live pools yet. Be the dev who lights the first one."
          action={
            <Link to="/create" className={furnoButton()}>
              Create a pool
            </Link>
          }
        />
      )}
    </section>
  );
};
