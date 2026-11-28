/** Market data from DexScreener (free, no key). Only returns data for tokens with a real mainnet market. */

export interface MarketData {
  priceUsd: number;
  marketCap: number | null;
  liquidityUsd: number | null;
  volume24h: number | null;
  change24h: number | null;
  dex: string;
  url: string;
}

interface DexPair {
  chainId: string;
  dexId: string;
  url: string;
  priceUsd?: string;
  marketCap?: number;
  fdv?: number;
  liquidity?: { usd?: number };
  volume?: { h24?: number };
  priceChange?: { h24?: number };
}

export async function fetchMarket(mint: string, signal?: AbortSignal): Promise<MarketData | null> {
  const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${mint}`, { signal });
  if (!res.ok) throw new Error('Price service unavailable');
  const json = (await res.json()) as { pairs?: DexPair[] | null };
  const pairs = (json.pairs ?? []).filter((p) => p.chainId === 'solana' && p.priceUsd);
  if (!pairs.length) return null;
  // Deepest liquidity = most trustworthy price.
  const best = pairs.sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0];
  return {
    priceUsd: Number(best.priceUsd),
    marketCap: best.marketCap ?? best.fdv ?? null,
    liquidityUsd: best.liquidity?.usd ?? null,
    volume24h: best.volume?.h24 ?? null,
    change24h: best.priceChange?.h24 ?? null,
    dex: best.dexId,
    url: best.url,
  };
}

export function formatUsd(n: number): string {
  if (n >= 1) return `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (n >= 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toPrecision(3)}`;
}

export function formatUsdCompact(n: number): string {
  return `$${new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(n)}`;
}
