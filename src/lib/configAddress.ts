/** Deployed Furno program (devnet). Source: contracts/interfaces/metadata.json */
export const PROGRAM_ID = 'HwtE8gt2dbEMag4Z6ZdRhf5L81VZvdJzikWBDdmRRR95';

/** Config PDA ['config', authority] created at deploy time. */
export const configAddress = 'HnLLQsyfeFKrZn2shdTYuLpoo2sTdqyezVCwQeESnGEM';

/** GlobalState PDA seeds — holds pool_count used to derive the next pool PDA. */
export const GLOBAL_STATE_SEED = 'global';

export const NETWORK = 'devnet';

/**
 * RPC traffic goes through the `solana-rpc` Supabase edge function, which holds the
 * private RPC URL in the SOLANA_RPC_URL secret. No provider key ships in the client.
 */
export const RPC_ENDPOINT: string = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/solana-rpc`;

/** Public devnet websocket, used for signature subscriptions (the proxy only handles HTTP). */
export const RPC_WS_ENDPOINT = 'wss://api.devnet.solana.com';

/** Attaches the Supabase anon key so the edge function gateway accepts the request. */
export const rpcFetchMiddleware = (
  info: Parameters<typeof fetch>[0],
  init: RequestInit | undefined,
  fetchFn: (info: Parameters<typeof fetch>[0], init?: RequestInit) => void,
) => {
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
  fetchFn(info, {
    ...init,
    headers: { ...(init?.headers as Record<string, string>), Authorization: `Bearer ${key}`, apikey: key },
  });
};
