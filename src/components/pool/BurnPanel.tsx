import { useMemo, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { Flame } from 'lucide-react';
import type { PoolView, PositionView } from '@/lib/furnoTypes';
import { BPS_DENOM, bpsToPercent, formatAmount, parseAmount, poolStatus, rewardFor, toInputString } from '@/lib/format';
import { FurnoButton } from '../FurnoButton';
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
import { useFurnoSdk } from '@/hooks/useFurno';
import { useTx } from '@/hooks/useTx';

interface BurnPanelProps {
  pool: PoolView;
  position: PositionView | null | undefined;
  balance: bigint | undefined;
  onDone: () => void;
}

const minBig = (...xs: bigint[]) => xs.reduce((a, b) => (b < a ? b : a));

export const BurnPanel = ({ pool, position, balance, onDone }: BurnPanelProps) => {
  const { publicKey } = useWallet();
  const { setVisible } = useWalletModal();
  const sdk = useFurnoSdk();
  const { run, pending } = useTx();
  const [input, setInput] = useState('');
  const [confirm, setConfirm] = useState(false);

  const status = poolStatus(pool);
  const amount = parseAmount(input, pool.decimals);
  const burnedSoFar = position?.totalBurned ?? 0n;

  const maxBurn = useMemo(() => {
    const caps: bigint[] = [balance ?? 0n];
    if (pool.maxBurnPerWallet > 0n) caps.push(pool.maxBurnPerWallet > burnedSoFar ? pool.maxBurnPerWallet - burnedSoFar : 0n);
    if (pool.rewardBps > 0) caps.push((pool.rewardAvailable * BigInt(BPS_DENOM)) / BigInt(pool.rewardBps));
    return minBig(...caps);
  }, [balance, pool, burnedSoFar]);

  const reward = amount ? rewardFor(amount, pool.rewardBps) : 0n;

  const problem = (() => {
    if (status === 'upcoming') return 'This pool hasn\u2019t started yet.';
    if (status === 'ended' || status === 'closed') return 'This pool is no longer accepting burns.';
    if (status === 'depleted') return 'Rewards are fully reserved. Waiting on a dev top-up.';
    if (pool.maxBurnPerWallet > 0n && burnedSoFar >= pool.maxBurnPerWallet) return 'You\u2019ve hit this pool\u2019s per-wallet limit.';
    if (!input) return null;
    if (amount === null) return `Enter a valid amount (max ${pool.decimals} decimals).`;
    if (amount === 0n) return 'Amount must be greater than zero.';
    if (amount < pool.minBurn) return `Minimum burn is ${formatAmount(pool.minBurn, pool.decimals)}.`;
    if (balance !== undefined && amount > balance) return 'Not enough tokens in your wallet.';
    if (pool.maxBurnPerWallet > 0n && amount + burnedSoFar > pool.maxBurnPerWallet)
      return `Per-wallet cap: you can burn ${formatAmount(pool.maxBurnPerWallet - burnedSoFar, pool.decimals)} more.`;
    if (reward > pool.rewardAvailable) return 'Not enough rewards left in the pool for that amount.';
    return null;
  })();

  const disabled = !amount || amount === 0n || !!problem || !!pending;

  async function doBurn() {
    if (!amount) return;
    setConfirm(false);
    const res = await run('burn', () => sdk.burn(pool.address, amount), `Burned ${formatAmount(amount, pool.decimals)} $${pool.symbol}`);
    if (res) {
      setInput('');
      onDone();
    }
  }

  return (
    <div className="pop-card flex flex-col gap-5 p-6">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-2xl font-extrabold">
          <Flame className="h-6 w-6 text-primary" /> Burn
        </h3>
        <span className="rounded-full border-2 border-ink bg-secondary px-3 py-0.5 text-sm font-bold">
          {bpsToPercent(pool.rewardBps)} back
        </span>
      </div>

      <div className="rounded-2xl border-2 border-ink bg-background p-4 focus-within:ring-4 focus-within:ring-ring/25">
        <div className="mb-2 flex justify-between text-xs font-medium text-muted-foreground">
          <span>Amount to burn</span>
          {publicKey && (
            <span>
              Balance: <span className="num">{balance !== undefined ? formatAmount(balance, pool.decimals, 4) : '…'}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <input
            inputMode="decimal"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="0"
            className="num w-full min-w-0 bg-transparent text-3xl font-bold outline-none placeholder:text-muted-foreground/50"
          />
          <span className="num shrink-0 font-bold">${pool.symbol}</span>
        </div>
        {publicKey && (
          <div className="mt-3 flex gap-2">
            {[25, 50, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => setInput(toInputString((maxBurn * BigInt(pct)) / 100n, pool.decimals))}
                className="rounded-full border-2 border-ink bg-card px-3 py-0.5 text-xs font-bold hover:bg-muted"
              >
                {pct === 100 ? 'MAX' : `${pct}%`}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between rounded-2xl border-2 border-dashed border-ink/40 px-4 py-3">
        <span className="text-sm font-medium">You'll be able to claim</span>
        <span className="num text-xl font-bold">
          {formatAmount(reward, pool.decimals, 4)} <span className="text-sm">${pool.symbol}</span>
        </span>
      </div>

      {problem && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{problem}</p>}

      {publicKey ? (
        <FurnoButton size="lg" disabled={disabled} onClick={() => setConfirm(true)}>
          {pending === 'burn' ? 'Burning…' : 'Light it up'}
        </FurnoButton>
      ) : (
        <FurnoButton size="lg" onClick={() => setVisible(true)}>
          Connect wallet to burn
        </FurnoButton>
      )}

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent className="rounded-2xl border-2 border-ink bg-card shadow-pop-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl font-extrabold">This is permanent.</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              You're about to burn{' '}
              <strong className="num text-foreground">
                {amount ? formatAmount(amount, pool.decimals, 4) : 0} ${pool.symbol}
              </strong>
              . They'll be destroyed forever. You'll be able to claim{' '}
              <strong className="num text-foreground">{formatAmount(reward, pool.decimals, 4)}</strong> back from the pool.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-2 border-ink">Not yet</AlertDialogCancel>
            <AlertDialogAction
              onClick={doBurn}
              className="rounded-full border-2 border-ink bg-primary font-display font-bold text-primary-foreground hover:bg-primary/90"
            >
              Burn it
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
