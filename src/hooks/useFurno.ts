import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAnchorWallet, useConnection } from '@solana/wallet-adapter-react';
import { FurnoSDK } from '@/lib/furno';
import type { ActivityItem, BurnEvent, PoolView, PositionView, SDKResult, TokenStats } from '@/lib/furnoTypes';

/** Shared SDK instance; read-only when no wallet is connected. */
export function useFurnoSdk() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  return useMemo(() => new FurnoSDK(connection, wallet ?? null), [connection, wallet]);
}

interface Loadable<T> {
  data: T | undefined;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

/** Generic loader around SDKResult-returning functions. Pass `null` to skip. */
function useLoadable<T>(loader: (() => Promise<SDKResult<T>>) | null, key: string): Loadable<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState<boolean>(!!loader);
  const [error, setError] = useState<string | null>(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const refresh = useCallback(async () => {
    const fn = loaderRef.current;
    if (!fn) {
      setLoading(false);
      setData(undefined);
      return;
    }
    setLoading(true);
    const res = await fn();
    if (res.success) {
      setData(res.data);
      setError(null);
    } else {
      console.error('[furno] load failed:', res.error);
      setError(res.error ?? 'Failed to load');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [key, refresh]);

  return { data, loading, error, refresh };
}

export function usePools() {
  const sdk = useFurnoSdk();
  return useLoadable<PoolView[]>(() => sdk.fetchAllPools(), 'pools');
}

export function usePool(address?: string) {
  const sdk = useFurnoSdk();
  return useLoadable<PoolView | null>(address ? () => sdk.fetchPool(address) : null, `pool:${address}`);
}

export function usePoolPositions(pool?: string) {
  const sdk = useFurnoSdk();
  return useLoadable<PositionView[]>(pool ? () => sdk.fetchPoolPositions(pool) : null, `positions:${pool}`);
}

export function useMyPosition(pool?: string) {
  const sdk = useFurnoSdk();
  const user = sdk.walletAddress;
  return useLoadable<PositionView | null>(
    pool && user ? () => sdk.fetchPosition(pool, user) : null,
    `position:${pool}:${user}`,
  );
}

export function useMyPositions() {
  const sdk = useFurnoSdk();
  const user = sdk.walletAddress;
  return useLoadable<PositionView[]>(user ? () => sdk.fetchUserPositions(user) : null, `mypositions:${user}`);
}

export function useMyActivity(positions: PositionView[] | undefined) {
  const sdk = useFurnoSdk();
  const key = positions?.map((p) => p.address).join(',') ?? '';
  return useLoadable<ActivityItem[]>(
    positions && positions.length ? () => sdk.fetchActivity(positions) : null,
    `activity:${key}`,
  );
}

export function useTokenStats(mint?: string) {
  const sdk = useFurnoSdk();
  return useLoadable<TokenStats>(mint ? () => sdk.fetchTokenStats(mint) : null, `tokenstats:${mint}`);
}

export function usePoolBurnHistory(pool?: string) {
  const sdk = useFurnoSdk();
  return useLoadable<BurnEvent[]>(pool ? () => sdk.fetchPoolBurnHistory(pool) : null, `burnhist:${pool}`);
}

export function useTokenBalance(mint?: string) {
  const sdk = useFurnoSdk();
  const user = sdk.walletAddress;
  return useLoadable<bigint>(
    mint && user ? () => sdk.fetchTokenBalance(user, mint) : null,
    `bal:${mint}:${user}`,
  );
}
