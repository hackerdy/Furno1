import { useMemo } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ExternalLink } from 'lucide-react';
import type { PoolView } from '@/lib/furnoTypes';
import { usePoolBurnHistory, useTokenStats } from '@/hooks/useFurno';
import { useTokenMarket } from '@/hooks/useTokenMarket';
import { explorerAccount, formatAmount, shortAddr } from '@/lib/format';
import { formatUsd, formatUsdCompact } from '@/lib/dexscreener';

interface TokenStatsProps {
  pool: PoolView;
  /** Every Furno pool, used to total burns for the same mint. */
  allPools: PoolView[] | undefined;
}

const toNum = (raw: bigint, decimals: number) => Number(raw) / 10 ** decimals;

const Skeleton = ({ className }: { className: string }) => <div className={`animate-pulse rounded-xl bg-muted ${className}`} />;

export const TokenStats = ({ pool, allPools }: TokenStatsProps) => {
  const stats = useTokenStats(pool.mint);
  const history = usePoolBurnHistory(pool.address);
  const market = useTokenMarket(pool.mint);

  const sameMint = useMemo(() => (allPools ?? [pool]).filter((p) => p.mint === pool.mint), [allPools, pool]);
  const burnedViaFurno = sameMint.reduce((s, p) => s + p.totalBurned, 0n);
  const lockedInVaults = sameMint.reduce((s, p) => (p.isClosed ? s : s + p.rewardAvailable + p.pendingRewards), 0n);

  const supply = stats.data?.supply;
  const circulating = supply !== undefined ? (supply > lockedInVaults ? supply - lockedInVaults : 0n) : undefined;
  const burnedPct =
    supply !== undefined && supply + burnedViaFurno > 0n
      ? Number((burnedViaFurno * 10000n) / (supply + burnedViaFurno)) / 100
      : 0;

  // Rebuild supply over time by walking back from today's supply through the burn log.
  const chartData = useMemo(() => {
    if (supply === undefined || !history.data) return [];
    const dec = pool.decimals;
    let running = supply;
    const points: { t: number; supply: number; burned: number }[] = [
      { t: Date.now(), supply: toNum(supply, dec), burned: 0 },
    ];
    for (let i = history.data.length - 1; i >= 0; i--) {
      const ev = history.data[i];
      points.unshift({ t: ev.timestamp * 1000, supply: toNum(running, dec), burned: toNum(ev.amount, dec) });
      running += ev.amount;
    }
    points.unshift({ t: (history.data[0]?.timestamp ?? Math.floor(Date.now() / 1000)) * 1000 - 1, supply: toNum(running, dec), burned: 0 });
    return points;
  }, [supply, history.data, pool.decimals]);

  const m = market.data;
  const cards: [string, string, string?][] = [
    ['Total supply', supply !== undefined ? formatAmount(supply, pool.decimals) : '…'],
    ['Circulating', circulating !== undefined ? formatAmount(circulating, pool.decimals) : '…', 'Excludes rewards held in Furno vaults'],
    ['Burned via Furno', formatAmount(burnedViaFurno, pool.decimals), `${formatAmount(pool.totalBurned, pool.decimals)} in this pool`],
    ['% of supply burned', `${burnedPct.toFixed(burnedPct < 1 ? 3 : 2)}%`, 'Of supply before Furno burns'],
  ];

  return (
    <section className="mb-10 flex flex-col gap-6">
      <h2 className="text-2xl font-extrabold">Token on-chain</h2>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(([k, v, hint]) => (
          <div key={k} className="pop-card p-5">
            <div className="text-sm font-medium text-muted-foreground">{k}</div>
            {stats.loading && !stats.data ? (
              <Skeleton className="mt-2 h-9 w-24" />
            ) : (
              <div className="num mt-1 text-2xl font-bold">{v}</div>
            )}
            {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
          </div>
        ))}
      </div>

      {/* Market */}
      <div className="pop-card bg-secondary p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-extrabold">Market</h3>
          {m && (
            <a href={m.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs underline hover:text-primary">
              {m.dex} on DexScreener <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
        {market.loading ? (
          <Skeleton className="h-10 w-full" />
        ) : m ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              ['Price', formatUsd(m.priceUsd)],
              ['Market cap', m.marketCap ? formatUsdCompact(m.marketCap) : '—'],
              ['Liquidity', m.liquidityUsd ? formatUsdCompact(m.liquidityUsd) : '—'],
              ['24h change', m.change24h !== null ? `${m.change24h > 0 ? '+' : ''}${m.change24h.toFixed(2)}%` : '—'],
            ].map(([k, v]) => (
              <div key={k}>
                <div className="text-xs text-muted-foreground">{k}</div>
                <div className="num text-xl font-bold">{v}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {market.error ?? 'No market price. Price data only exists for tokens trading on mainnet, not devnet test tokens.'}
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Chart */}
        <div className="pop-card p-5">
          <div className="mb-1 flex items-center justify-between">
            <h3 className="text-lg font-extrabold">Supply over time</h3>
            <span className="text-xs text-muted-foreground">
              <span className="num">{history.data?.length ?? 0}</span> recent burns
            </span>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">Rebuilt from this pool&apos;s burn log. Drops mark burns.</p>
          {history.loading && !history.data ? (
            <Skeleton className="h-56 w-full" />
          ) : (history.data?.length ?? 0) === 0 ? (
            <p className="grid h-56 place-items-center text-center text-sm text-muted-foreground">
              No burns in this pool yet. The curve appears after the first burn.
            </p>
          ) : (
            <div className="h-56 w-full text-primary">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="supplyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="currentColor" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.12} vertical={false} />
                  <XAxis
                    dataKey="t"
                    type="number"
                    scale="time"
                    domain={['dataMin', 'dataMax']}
                    tickFormatter={(t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    tick={{ fontSize: 11 }}
                    stroke="currentColor"
                    strokeOpacity={0.3}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    width={56}
                    tickFormatter={(v: number) => new Intl.NumberFormat('en-US', { notation: 'compact' }).format(v)}
                    tick={{ fontSize: 11 }}
                    stroke="currentColor"
                    strokeOpacity={0.3}
                  />
                  <Tooltip
                    formatter={(v: number) => [v.toLocaleString('en-US', { maximumFractionDigits: 2 }), 'Supply']}
                    labelFormatter={(t: number) => new Date(t).toLocaleString()}
                  />
                  <Area
                    type="stepAfter"
                    dataKey="supply"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    fill="url(#supplyFill)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Holders */}
        <div className="pop-card overflow-hidden">
          <div className="flex items-center justify-between border-b-2 border-ink px-5 py-4">
            <h3 className="text-lg font-extrabold">Top holders</h3>
            <span className="text-xs text-muted-foreground">Live from the mint</span>
          </div>
          {stats.loading && !stats.data ? (
            <div className="flex flex-col gap-2 p-5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-9" />
              ))}
            </div>
          ) : !stats.data || stats.data.holders.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">No holder data available.</p>
          ) : (
            <ol className="divide-y-2 divide-dashed divide-hairline">
              {stats.data.holders.map((h, i) => {
                const pct = stats.data!.supply > 0n ? Number((h.amount * 10000n) / stats.data!.supply) / 100 : 0;
                const isVault = h.account === pool.vault;
                return (
                  <li key={h.account} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                    <span className="num w-5 text-muted-foreground">{i + 1}</span>
                    <a
                      href={explorerAccount(h.owner)}
                      target="_blank"
                      rel="noreferrer"
                      className="num flex-1 truncate hover:text-primary"
                    >
                      {shortAddr(h.owner, 5)}
                      {isVault && <span className="ml-2 font-body text-xs font-bold text-primary">Pool vault</span>}
                    </a>
                    <span className="num text-xs text-muted-foreground">{pct.toFixed(2)}%</span>
                    <span className="num w-20 text-right font-bold">{formatAmount(h.amount, pool.decimals)}</span>
                  </li>
                );
              })}
            </ol>
          )}
          {stats.data && (
            <div className="border-t-2 border-ink px-5 py-3 text-xs text-muted-foreground">
              Mint authority:{' '}
              <span className="num">{stats.data.mintAuthority ? shortAddr(stats.data.mintAuthority, 5) : 'Revoked'}</span>
              {' · '}Freeze: <span className="num">{stats.data.freezeAuthority ? shortAddr(stats.data.freezeAuthority, 5) : 'None'}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
