import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PublicKey } from '@solana/web3.js';
import { Loader2 } from 'lucide-react';
import { PageHeading } from '@/components/PageHeading';
import { ConnectGate } from '@/components/ConnectGate';
import { Field, inputClass } from '@/components/create/Field';
import { FurnoButton } from '@/components/FurnoButton';
import { PoolCard } from '@/components/PoolCard';
import { Slider } from '@/components/ui/slider';
import { useFurnoSdk } from '@/hooks/useFurno';
import { useTx } from '@/hooks/useTx';
import type { MintInfo, PoolView } from '@/lib/furnoTypes';
import { BPS_DENOM, formatAmount, nowSec, parseAmount } from '@/lib/format';
import { cn } from '@/lib/utils';

const MAX_PCT = 1000;
const PRESETS = [0, 50, 100, 150, 200];

const toSec = (v: string) => (v ? Math.floor(new Date(v).getTime() / 1000) : 0);

const CreatePool = () => {
  const sdk = useFurnoSdk();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { run, pending } = useTx();

  const [mint, setMint] = useState(searchParams.get('mint') ?? '');
  const [mintInfo, setMintInfo] = useState<MintInfo | null>(null);
  const [mintErr, setMintErr] = useState<string | null>(null);
  const [mintLoading, setMintLoading] = useState(false);
  const [balance, setBalance] = useState<bigint | null>(null);

  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [imageUri, setImageUri] = useState('');
  const [description, setDescription] = useState('');
  const [pct, setPct] = useState(100);
  const [deposit, setDeposit] = useState('');
  const [minBurn, setMinBurn] = useState('');
  const [maxPerWallet, setMaxPerWallet] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');

  // Look up the mint whenever a valid-looking address is pasted
  useEffect(() => {
    setMintInfo(null);
    setBalance(null);
    setMintErr(null);
    const m = mint.trim();
    if (!m) return;
    try {
      new PublicKey(m);
    } catch {
      setMintErr('Not a valid Solana address.');
      return;
    }
    let cancelled = false;
    setMintLoading(true);
    (async () => {
      const info = await sdk.fetchMintInfo(m);
      if (cancelled) return;
      if (!info.success || !info.data) {
        setMintErr(info.error ?? 'Could not load that mint.');
      } else {
        setMintInfo(info.data);
        if (sdk.walletAddress) {
          const bal = await sdk.fetchTokenBalance(sdk.walletAddress, m);
          if (!cancelled && bal.success) setBalance(bal.data ?? 0n);
        }
      }
      setMintLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [mint, sdk]);

  const decimals = mintInfo?.decimals ?? 0;
  const bps = Math.round(pct * 100);
  const depositRaw = mintInfo ? parseAmount(deposit || '0', decimals) : null;
  const minRaw = mintInfo ? parseAmount(minBurn || '0', decimals) : null;
  const maxRaw = mintInfo ? parseAmount(maxPerWallet || '0', decimals) : null;
  const startSec = toSec(start);
  const endSec = toSec(end);

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!mintInfo) e.mint = mintErr ?? 'Paste your token mint address.';
    if (!name.trim()) e.name = 'Give your pool a name.';
    else if (new TextEncoder().encode(name).length > 32) e.name = 'Max 32 characters.';
    if (!symbol.trim()) e.symbol = 'Ticker required.';
    else if (new TextEncoder().encode(symbol).length > 10) e.symbol = 'Max 10 characters.';
    if (new TextEncoder().encode(imageUri).length > 200) e.imageUri = 'URL too long (200 max).';
    if (new TextEncoder().encode(description).length > 200) e.description = 'Max 200 characters.';
    if (pct < 0 || pct > MAX_PCT) e.pct = `Between 0% and ${MAX_PCT}%.`;
    if (mintInfo) {
      if (depositRaw === null) e.deposit = 'Invalid amount.';
      else if (bps > 0 && depositRaw === 0n) e.deposit = 'Fund the pool so burners can claim back.';
      else if (balance !== null && depositRaw > balance) e.deposit = 'More than your wallet balance.';
      if (minRaw === null) e.minBurn = 'Invalid amount.';
      if (maxRaw === null) e.maxPerWallet = 'Invalid amount.';
      if (minRaw !== null && maxRaw !== null && maxRaw > 0n && minRaw > maxRaw)
        e.maxPerWallet = 'Must be at least the minimum burn.';
    }
    if (endSec && endSec <= Math.max(startSec, nowSec())) e.end = 'End must be after the start and in the future.';
    return e;
  }, [mintInfo, mintErr, name, symbol, imageUri, description, pct, bps, depositRaw, balance, minRaw, maxRaw, startSec, endSec]);

  const valid = Object.keys(errors).length === 0;
  const coverage = bps > 0 && depositRaw ? (depositRaw * BigInt(BPS_DENOM)) / BigInt(bps) : null;

  const preview: PoolView = {
    address: 'preview',
    poolId: 0,
    creator: sdk.walletAddress ?? '',
    mint: mint,
    vault: '',
    tokenProgram: '',
    decimals,
    name: name || 'Your pool',
    symbol: symbol || 'TICKER',
    description,
    imageUri,
    rewardBps: bps,
    totalDeposited: depositRaw ?? 0n,
    rewardAvailable: depositRaw ?? 0n,
    pendingRewards: 0n,
    totalBurned: 0n,
    totalClaimed: 0n,
    minBurn: minRaw ?? 0n,
    maxBurnPerWallet: maxRaw ?? 0n,
    startTime: startSec || nowSec(),
    endTime: endSec,
    participants: 0,
    burnCount: 0,
    isClosed: false,
    createdAt: nowSec(),
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || !mintInfo) return;
    const res = await run(
      'create',
      () =>
        sdk.createPool({
          mint: mint.trim(),
          name: name.trim(),
          symbol: symbol.trim().replace(/^\$/, ''),
          description: description.trim(),
          imageUri: imageUri.trim(),
          rewardBps: bps,
          depositAmount: depositRaw ?? 0n,
          minBurn: minRaw ?? 0n,
          maxBurnPerWallet: maxRaw ?? 0n,
          startTime: startSec,
          endTime: endSec,
        }),
      'Pool is live',
    );
    if (res) navigate(`/pool/${res.pool}`);
  }

  return (
    <div className="container">
      <PageHeading
        eyebrow="For devs"
        title={
          <>
            Light a <span className="fire-text">furnace</span>
          </>
        }
        sub="Fund a reward pool, set your rules, and let the community do the burning."
      />

      <ConnectGate message="Connect the wallet holding the tokens you want to put in the reward pool.">
        <form onSubmit={submit} className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col gap-8">
            {/* Token */}
            <section className="pop-card flex flex-col gap-5 p-6">
              <h2 className="text-2xl font-extrabold">1. Token</h2>
              <Field
                label="Token mint address"
                error={mint ? errors.mint : null}
                hint={
                  mintLoading ? (
                    <span className="inline-flex items-center gap-1">
                      <Loader2 className="h-3 w-3 animate-spin" /> Looking up mint…
                    </span>
                  ) : mintInfo ? (
                    <>
                      <span className="num">{mintInfo.decimals}</span> decimals · your balance{' '}
                      <span className="num font-bold text-foreground">
                        {balance !== null ? formatAmount(balance, mintInfo.decimals, 4) : '…'}
                      </span>
                    </>
                  ) : (
                    'SPL Token and Token-2022 mints are supported.'
                  )
                }
              >
                <input className={cn(inputClass, 'num')} value={mint} onChange={(e) => setMint(e.target.value)} placeholder="Mint address" />
              </Field>
              <div className="grid gap-5 sm:grid-cols-[1fr_160px]">
                <Field label="Pool name" error={name ? errors.name : null}>
                  <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="The Great 20% Burn" />
                </Field>
                <Field label="Ticker" error={symbol ? errors.symbol : null}>
                  <input className={cn(inputClass, 'num uppercase')} value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="MEME" />
                </Field>
              </div>
              <Field label="Token image URL (optional)" error={errors.imageUri}>
                <input className={inputClass} value={imageUri} onChange={(e) => setImageUri(e.target.value)} placeholder="https://…/logo.png" />
              </Field>
              <Field label="Message to burners (optional)" error={errors.description} hint={`${description.length}/200`}>
                <textarea
                  className={cn(inputClass, 'h-24 resize-none py-3')}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="We promised a 20% burn. You do it, you get paid."
                />
              </Field>
            </section>

            {/* Rewards */}
            <section className="pop-card flex flex-col gap-5 p-6">
              <h2 className="text-2xl font-extrabold">2. Rewards</h2>
              <Field label="Claim-back rate" error={errors.pct} hint="How much burners get back per token burned. 0% = pure burn, no rewards.">
                <div className="flex flex-col gap-4 rounded-xl border-2 border-ink bg-background p-4">
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min={0}
                      max={MAX_PCT}
                      step={1}
                      value={pct}
                      onChange={(e) => setPct(Math.max(0, Math.min(MAX_PCT, Number(e.target.value) || 0)))}
                      className="num w-28 bg-transparent text-4xl font-bold outline-none"
                    />
                    <span className="num text-3xl font-bold">%</span>
                  </div>
                  <Slider value={[Math.min(pct, 300)]} min={0} max={300} step={5} onValueChange={([v]) => setPct(v)} />
                  <div className="flex flex-wrap gap-2">
                    {PRESETS.map((p) => (
                      <button
                        type="button"
                        key={p}
                        onClick={() => setPct(p)}
                        className={cn(
                          'rounded-full border-2 border-ink px-3 py-0.5 text-sm font-bold',
                          pct === p ? 'bg-secondary' : 'bg-card hover:bg-muted',
                        )}
                      >
                        {p}%
                      </button>
                    ))}
                  </div>
                </div>
              </Field>
              <Field
                label="Reward deposit"
                error={mintInfo && deposit ? errors.deposit : bps > 0 && mintInfo && !deposit ? errors.deposit : null}
                hint={
                  coverage !== null && mintInfo
                    ? `Covers up to ${formatAmount(coverage, decimals)} tokens burned. You can top up later.`
                    : 'Transferred from your wallet into the pool vault.'
                }
              >
                <input className={cn(inputClass, 'num')} inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} placeholder="0" disabled={!mintInfo} />
              </Field>
            </section>

            {/* Rules */}
            <section className="pop-card flex flex-col gap-5 p-6">
              <h2 className="text-2xl font-extrabold">3. Rules</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Minimum burn" error={errors.minBurn} hint="Leave empty for no minimum.">
                  <input className={cn(inputClass, 'num')} inputMode="decimal" value={minBurn} onChange={(e) => setMinBurn(e.target.value)} placeholder="0" disabled={!mintInfo} />
                </Field>
                <Field label="Max burn per wallet" error={errors.maxPerWallet} hint="Leave empty for unlimited.">
                  <input className={cn(inputClass, 'num')} inputMode="decimal" value={maxPerWallet} onChange={(e) => setMaxPerWallet(e.target.value)} placeholder="Unlimited" disabled={!mintInfo} />
                </Field>
                <Field label="Start time" hint="Leave empty to start immediately.">
                  <input type="datetime-local" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} />
                </Field>
                <Field label="End time" error={errors.end} hint="Leave empty for no end date.">
                  <input type="datetime-local" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} />
                </Field>
              </div>
            </section>
          </div>

          {/* Preview */}
          <aside className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
            <span className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Preview</span>
            <PoolCard pool={preview} preview />
            <FurnoButton type="submit" size="lg" disabled={!valid || !!pending}>
              {pending === 'create' ? 'Lighting the furnace…' : 'Create pool'}
            </FurnoButton>
            {!valid && mint && (
              <ul className="list-inside list-disc text-sm text-muted-foreground">
                {Object.values(errors)
                  .slice(0, 3)
                  .map((e) => (
                    <li key={e}>{e}</li>
                  ))}
              </ul>
            )}
          </aside>
        </form>
      </ConnectGate>
    </div>
  );
};

export default CreatePool;
