import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import type { PoolView } from '@/lib/furnoTypes';
import { bpsToPercent, formatAmount, parseAmount, poolStatus } from '@/lib/format';
import { TokenAvatar } from '../TokenAvatar';
import { StatusBadge } from '../StatusBadge';
import { FurnoButton } from '../FurnoButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useFurnoSdk, useTokenBalance } from '@/hooks/useFurno';
import { useTx } from '@/hooks/useTx';
import { inputClass } from '../create/Field';
import { cn } from '@/lib/utils';

export const DevPoolRow = ({ pool, onDone }: { pool: PoolView; onDone: () => void }) => {
  const sdk = useFurnoSdk();
  const { run, pending } = useTx();
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const balance = useTokenBalance(topUpOpen ? pool.mint : undefined);
  const status = poolStatus(pool);
  const raw = parseAmount(amount, pool.decimals);
  const topUpErr =
    amount && (raw === null || raw === 0n)
      ? 'Enter a valid amount.'
      : raw && balance.data !== undefined && raw > balance.data
        ? 'More than your balance.'
        : null;

  const stats = [
    ['Rate', bpsToPercent(pool.rewardBps)],
    ['Burned', formatAmount(pool.totalBurned, pool.decimals)],
    ['Unreserved', formatAmount(pool.rewardAvailable, pool.decimals)],
    ['Owed to burners', formatAmount(pool.pendingRewards, pool.decimals)],
    ['Burners', pool.participants.toString()],
  ];

  return (
    <div className="pop-card flex flex-col gap-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <TokenAvatar imageUri={pool.imageUri} symbol={pool.symbol} />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-xl font-extrabold">{pool.name}</h3>
              <StatusBadge status={status} />
            </div>
            <div className="num text-sm text-muted-foreground">
              ${pool.symbol} · pool #{pool.poolId}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/pool/${pool.address}`} className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium hover:bg-muted">
            View <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          {!pool.isClosed && (
            <>
              <FurnoButton size="sm" variant="yolk" onClick={() => setTopUpOpen(true)}>
                Top up
              </FurnoButton>
              <FurnoButton size="sm" variant="ghost" onClick={() => setCloseOpen(true)}>
                Close & withdraw
              </FurnoButton>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-xl border-2 border-dashed border-hairline p-3">
            <div className="text-xs text-muted-foreground">{k}</div>
            <div className="num font-bold">{v}</div>
          </div>
        ))}
      </div>

      {/* Top up */}
      <Dialog open={topUpOpen} onOpenChange={setTopUpOpen}>
        <DialogContent className="rounded-2xl border-2 border-ink bg-card shadow-pop-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-extrabold">Add fuel</DialogTitle>
            <DialogDescription>Top up the reward pool for {pool.name}.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <input className={cn(inputClass, 'num')} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" inputMode="decimal" />
            <span className={cn('text-xs', topUpErr ? 'text-destructive' : 'text-muted-foreground')}>
              {topUpErr ?? (
                <>
                  Balance: <span className="num">{balance.data !== undefined ? formatAmount(balance.data, pool.decimals, 4) : '…'}</span>
                </>
              )}
            </span>
          </div>
          <FurnoButton
            disabled={!raw || !!topUpErr || !!pending}
            onClick={async () => {
              if (!raw) return;
              const r = await run('topup', () => sdk.topUp(pool.address, raw), 'Pool topped up');
              if (r) {
                setTopUpOpen(false);
                setAmount('');
                onDone();
              }
            }}
          >
            {pending === 'topup' ? 'Adding…' : 'Top up'}
          </FurnoButton>
        </DialogContent>
      </Dialog>

      {/* Close */}
      <AlertDialog open={closeOpen} onOpenChange={setCloseOpen}>
        <AlertDialogContent className="rounded-2xl border-2 border-ink bg-card shadow-pop-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl font-extrabold">Close this pool?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              No more burns will be accepted. The unreserved{' '}
              <strong className="num text-foreground">
                {formatAmount(pool.rewardAvailable, pool.decimals, 4)} ${pool.symbol}
              </strong>{' '}
              returns to your wallet. The{' '}
              <strong className="num text-foreground">{formatAmount(pool.pendingRewards, pool.decimals, 4)}</strong> owed to burners stays
              in the vault for them to claim.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-2 border-ink">Keep burning</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full border-2 border-ink bg-destructive font-display font-bold text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                const r = await run('close', () => sdk.closePool(pool.address), 'Pool closed');
                if (r) onDone();
              }}
            >
              Close & withdraw
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
