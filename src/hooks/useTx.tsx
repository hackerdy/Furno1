import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { explorerTx } from '@/lib/format';
import type { SDKResult } from '@/lib/furnoTypes';

/** Runs a transaction-returning SDK call with loading state and toasts. */
export function useTx() {
  const { toast } = useToast();
  const [pending, setPending] = useState<string | null>(null);

  async function run<T extends { signature: string }>(
    label: string,
    fn: () => Promise<SDKResult<T>>,
    successTitle: string,
  ): Promise<T | null> {
    setPending(label);
    try {
      const res = await fn();
      if (!res.success || !res.data) {
        toast({ title: 'Transaction failed', description: res.error ?? 'Unknown error', variant: 'destructive' });
        return null;
      }
      toast({
        title: successTitle,
        description: (
          <a href={explorerTx(res.data.signature)} target="_blank" rel="noreferrer" className="underline">
            View on Solscan
          </a>
        ),
      });
      return res.data;
    } finally {
      setPending(null);
    }
  }

  return { run, pending };
}
