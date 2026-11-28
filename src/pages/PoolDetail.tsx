import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Copy } from 'lucide-react';
import { usePool, usePools, usePoolPositions, useMyPosition, useTokenBalance, useFurnoSdk } from '@/hooks/useFurno';
import { bpsToPercent, formatAmount, poolStatus, poolUsedPct, shortAddr } from '@/lib/format';
import { TokenAvatar } from '@/components/TokenAvatar';
import { StatusBadge } from '@/components/StatusBadge';
import { BurnPanel } from '@/components/pool/BurnPanel';
import { ClaimCard } from '@/components/pool/ClaimCard';
import { Leaderboard } from '@/components/pool/Leaderboard';
import { PoolRules } from '@/components/pool/PoolRules';
import { TokenStats } from '@/components/pool/TokenStats';
import { EmptyState } from '@/components/EmptyState';
import { furnoButton } from '@/components/FurnoButton';
import { useToast } from '@/hooks/use-toast';

const PoolDetail = () => {
  const { address } = useParams();
  const sdk = useFurnoSdk();
  const { toast } = useToast();
  const pool = usePool(address);
  const allPools = usePools();
  const positions = usePoolPositions(address);
  const mine = useMyPosition(address);
  const balance = useTokenBalance(pool.data?.mint);

  const refreshAll = () => {
    pool.refresh();
    positions.refresh();
    mine.refresh();
    balance.refresh();
  };

  if (pool.loading && !pool.data) {
    return (
      <div className="container grid gap-8 py-12 lg:grid-cols-[1.4fr_1fr]">
        <div className="h-[420px] animate-pulse rounded-2xl bg-muted" />
        <div className="h-[420px] animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  if (!pool.data) {
    return (
      <div className="container py-16">
        <EmptyState
          title="Pool not found"
          body={pool.error ?? 'That address isn\u2019t a Furno pool.'}
          action={
            <Link to="/pools" className={furnoButton()}>
              Back to pools
            </Link>
          }
        />
      </div>
    );
  }

  const p = pool.data;
  const status = poolStatus(p);
  const used = poolUsedPct(p);

  const stats = [
    ['Claim-back rate', bpsToPercent(p.rewardBps)],
    ['Total burned', formatAmount(p.totalBurned, p.decimals)],
    ['Rewards left', formatAmount(p.rewardAvailable, p.decimals)],
    ['Burners', p.participants.toLocaleString()],
  ];

  return (
    <div className="container pb-10 pt-8">
      <Link to="/pools" className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> All pools
      </Link>

      {/* Header */}
      <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-5">
          <TokenAvatar imageUri={p.imageUri} symbol={p.symbol} className="h-20 w-20 text-2xl shadow-pop" />
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-4xl font-extrabold leading-none md:text-5xl">{p.name}</h1>
              <StatusBadge status={status} />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span className="num font-bold text-foreground">${p.symbol}</span>
              <button
                className="num inline-flex items-center gap-1 hover:text-primary"
                onClick={() => {
                  navigator.clipboard.writeText(p.mint);
                  toast({ title: 'Mint copied' });
                }}
              >
                {shortAddr(p.mint, 6)} <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {p.description && <p className="-mt-4 mb-10 max-w-3xl text-lg text-muted-foreground">{p.description}</p>}

      {/* Stats */}
      <div className="mb-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([k, v], i) => (
          <div key={k} className={`pop-card p-5 ${i === 0 ? 'bg-primary text-primary-foreground' : ''}`}>
            <div className="text-sm font-medium opacity-80">{k}</div>
            <div className="num mt-1 text-3xl font-bold">{v}</div>
          </div>
        ))}
      </div>

      {p.rewardBps > 0 && (
        <div className="mb-10">
          <div className="mb-2 flex justify-between text-sm font-medium">
            <span>Reward pool used</span>
            <span className="num">
              {used.toFixed(1)}% of {formatAmount(p.totalDeposited, p.decimals)}
            </span>
          </div>
          <div className="h-5 overflow-hidden rounded-full border-2 border-ink bg-card shadow-pop-sm">
            <div className="fire-fill h-full transition-[width] duration-700" style={{ width: `${used}%` }} />
          </div>
        </div>
      )}

      <TokenStats pool={p} allPools={allPools.data} />

      <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr]">
        <div className="order-2 flex flex-col gap-8 lg:order-1">
          <Leaderboard pool={p} positions={positions.data} loading={positions.loading} me={sdk.walletAddress} />
        </div>
        <div className="order-1 flex flex-col gap-8 lg:order-2">
          <BurnPanel pool={p} position={mine.data} balance={balance.data} onDone={refreshAll} />
          {sdk.walletAddress && <ClaimCard pool={p} position={mine.data} onDone={refreshAll} />}
          <PoolRules pool={p} />
        </div>
      </div>
    </div>
  );
};

export default PoolDetail;
