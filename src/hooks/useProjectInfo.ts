import { useEffect, useState } from 'react';
import { useConnection } from '@solana/wallet-adapter-react';
import { fetchProjectInfo, type ProjectInfo } from '@/lib/projectInfo';

export function useProjectInfo(mint?: string) {
  const { connection } = useConnection();
  const [data, setData] = useState<ProjectInfo | null>(null);
  const [loading, setLoading] = useState(!!mint);

  useEffect(() => {
    if (!mint) return;
    const ctrl = new AbortController();
    setLoading(true);
    fetchProjectInfo(connection, mint, ctrl.signal)
      .then((d) => {
        if (!ctrl.signal.aborted) setData(d);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setData(null);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [mint, connection]);

  return { data, loading };
}
