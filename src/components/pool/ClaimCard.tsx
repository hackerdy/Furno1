import type { PoolView, PositionView } from '@/lib/furnoTypes';
import { formatAmount } from '@/lib/format';
import { FurnoButton } from '../FurnoButton';
import { useFurnoSdk } from '@/hooks/useFurno';
import { useTx } from '@/hooks/useTx';

interface ClaimCardProps {
  pool: PoolView;
  position: PositionView | null | undefined;
  onDone: () => void;
}

export const ClaimCard = ({ pool, position, onDone }: ClaimCardProps) => {
  const sdk = useFurnoSdk();
  const { run, pending } = useTx();
  const claimable = position ? position.totalEarned - position.totalClaimed : 0n;

  async function claim() {
    const res = await run('claim', () => sdk.claim(pool.address), `Claimed ${formatAmount(claimable, pool.decimals)} $${pool.symbol}`);
    if (res) onDone();
  }

  return (
    <div className="pop-card flex flex-col gap-4 bg-secondary p-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-extrabold">Your stash</h3>
        <span className="text-xs font-bold uppercase tracking-wider">
          <span className="num">{position?.burnCount ?? 0}</span> burns
        </span>
      </div>
      <div>
        <div className="text-sm font-medium">Ready to claim</div>
        <div className="num text-4xl font-bold leading-tight">
          {formatAmount(claimable, pool.decimals, 4)} <span className="text-base">${pool.symbol}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl border-2 border-ink bg-card p-3">
          <div className="text-xs text-muted-foreground">You burned</div>
          <div className="num font-bold">{formatAmount(position?.totalBurned ?? 0n, pool.decimals)}</div>
        </div>
        <div className="rounded-xl border-2 border-ink bg-card p-3">
          <div className="text-xs text-muted-foreground">Claimed so far</div>
          <div className="num font-bold">{formatAmount(position?.totalClaimed ?? 0n, pool.decimals)}</div>
        </div>
      </div>
      <FurnoButton variant="ink" size="lg" disabled={claimable <= 0n || !!pending} onClick={claim}>
        {pending === 'claim' ? 'Claiming…' : claimable > 0n ? 'Claim back' : 'Nothing to claim yet'}
      </FurnoButton>
    </div>
  );
};
