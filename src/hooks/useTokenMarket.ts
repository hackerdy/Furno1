import { useEffect, useState } from 'react';
import { fetchMarket, type MarketData } from '@/lib/dexscreener';

/** DexScreener lookup. `data === null` after loading means the token has no market. */
export function useTokenMarket(mint?: string) {
  const [data, setData] = useState<MarketData | null | undefined>(undefined);
  const [loading, setLoading] = useState(!!mint);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mint) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    fetchMarket(mint, ctrl.signal)
      .then((m) => setData(m))
      .catch((e) => {
        if (ctrl.signal.aborted) return;
        setError(e instanceof Error ? e.message : 'Failed to load price');
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [mint]);

  return { data, loading, error };
}
