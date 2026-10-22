import { Link } from 'react-router-dom';
import { ArrowUpRight, Flame, Gift } from 'lucide-react';
import { PageHeading } from '@/components/PageHeading';
import { ConnectGate } from '@/components/ConnectGate';
import { EmptyState } from '@/components/EmptyState';
import { TokenAvatar } from '@/components/TokenAvatar';
import { FurnoButton, furnoButton } from '@/components/FurnoButton';
import { useFurnoSdk, useMyActivity, useMyPositions, usePools } from '@/hooks/useFurno';
import { useTx } from '@/hooks/useTx';
import { explorerTx, formatAmount, formatDate } from '@/lib/format';
import type { PoolView, PositionView } from '@/lib/furnoTypes';

const PositionRow = ({ pos, pool, onDone }: { pos: PositionView; pool: PoolView; onDone: () => void }) => {
  const sdk = useFurnoSdk();
  const { run, pending } = useTx();
  const claimable = pos.totalEarned - pos.totalClaimed;

  return (
    <div className="pop-card flex flex-col gap-4 p-5 md:flex-row md:items-center">
      <Link to={`/pool/${pool.address}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-primary">
        <TokenAvatar imageUri={pool.imageUri} symbol={pool.symbol} />
        <div className="min-w-0">
          <div className="truncate font-display text-lg font-extrabold">{pool.name}</div>
          <div className="num text-sm text-muted-foreground">${pool.symbol}</div>
        </div>
      </Link>
      <div className="grid grid-cols-3 gap-4 text-sm md:w-[420px]">
        <div>
          <div className="text-xs text-muted-foreground">Burned</div>
          <div className="num font-bold">{formatAmount(pos.totalBurned, pool.decimals)}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Earned</div>
          <div className="num font-bold">{formatAmount(pos.totalEarned, pool.decimals)}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Claimable</div>
          <div className="num font-bold text-primary">{formatAmount(claimable, pool.decimals)}</div>
        </div>
      </div>
      <FurnoButton
        size="sm"
        variant={claimable > 0n ? 'yolk' : 'ghost'}
        disabled={claimable <= 0n || !!pending}
        onClick={async () => {
          const r = await run('claim', () => sdk.claim(pool.address), `Claimed $${pool.symbol}`);
          if (r) onDone();
        }}
      >
        {pending ? 'Claiming…' : 'Claim'}
      </FurnoButton>
    </div>
  );
};

const ActivityInner = () => {
  const positions = useMyPositions();
  const pools = usePools();
  const activity = useMyActivity(positions.data);
  const poolMap = new Map((pools.data ?? []).map((p) => [p.address, p]));

  const refresh = () => {
    positions.refresh();
    pools.refresh();
    activity.refresh();
  };

  if ((positions.loading && !positions.data) || (pools.loading && !pools.data)) {
    return (
      <div className="flex flex-col gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    );
  }

  const rows = (positions.data ?? []).filter((p) => poolMap.has(p.pool));

  if (!rows.length) {
    return (
      <EmptyState
        title="Nothing burned yet"
        body="Find a pool from your favorite project and torch a few tokens."
        action={
          <Link to="/pools" className={furnoButton()}>
            Explore pools
          </Link>
        }
      />
    );
  }

  const totalBurns = rows.reduce((s, r) => s + r.burnCount, 0);
  const claimablePools = rows.filter((r) => r.totalEarned > r.totalClaimed).length;

  return (
    <div className="flex flex-col gap-12">
      <div className="grid grid-cols-3 gap-4">
        {[
          ['Pools joined', rows.length],
          ['Burn txs', totalBurns],
          ['Ready to claim', claimablePools],
        ].map(([k, v], i) => (
          <div key={k} className={`pop-card p-5 ${i === 2 && claimablePools ? 'bg-secondary' : ''}`}>
            <div className="text-sm text-muted-foreground">{k}</div>
            <div className="num text-3xl font-bold">{v}</div>
          </div>
        ))}
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-3xl font-extrabold">Your pools</h2>
        {rows.map((pos) => (
          <PositionRow key={pos.address} pos={pos} pool={poolMap.get(pos.pool)!} onDone={refresh} />
        ))}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-3xl font-extrabold">Burn history</h2>
        <div className="pop-card overflow-hidden">
          {activity.loading && !activity.data ? (
            <div className="flex flex-col gap-2 p-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : !activity.data?.length ? (
            <p className="p-8 text-center text-muted-foreground">
              {activity.error ? `Couldn't load history: ${activity.error}` : 'No transactions found yet.'}
            </p>
          ) : (
            <ul className="divide-y-2 divide-dashed divide-hairline">
              {activity.data.map((a) => {
                const pool = poolMap.get(a.pool);
                const dec = pool?.decimals ?? 0;
                return (
                  <li key={a.signature + a.kind} className="flex items-center gap-4 px-5 py-3">
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-ink ${a.kind === 'burn' ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}
                    >
                      {a.kind === 'burn' ? <Flame className="h-4 w-4" /> : <Gift className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">
                        {a.kind === 'burn' ? 'Burned' : 'Claimed'}{' '}
                        <span className="num font-bold">{formatAmount(a.amount, dec, 4)}</span> ${pool?.symbol}
                        {a.kind === 'burn' && a.reward > 0n && (
                          <span className="text-muted-foreground">
                            {' '}
                            · earned <span className="num">{formatAmount(a.reward, dec, 4)}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {pool?.name} · {formatDate(a.timestamp)}
                      </div>
                    </div>
                    <a href={explorerTx(a.signature)} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-primary" aria-label="View transaction">
                      <ArrowUpRight className="h-5 w-5" />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};

const Activity = () => (
  <div className="container">
    <PageHeading eyebrow="My burns" title="Your burn record" sub="Every token you torched, every reward you earned." />
    <ConnectGate message="Connect your wallet to see your burns and claim your rewards.">
      <ActivityInner />
    </ConnectGate>
  </div>
);

export default Activity;
