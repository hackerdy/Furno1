/** Deployed Furno program (devnet). Source: contracts/interfaces/metadata.json */
export const PROGRAM_ID = 'HwtE8gt2dbEMag4Z6ZdRhf5L81VZvdJzikWBDdmRRR95';

/** Config PDA ['config', authority] created at deploy time. */
export const configAddress = 'HnLLQsyfeFKrZn2shdTYuLpoo2sTdqyezVCwQeESnGEM';

/** GlobalState PDA seeds — holds pool_count used to derive the next pool PDA. */
export const GLOBAL_STATE_SEED = 'global';

export const NETWORK = 'devnet';

/** Set VITE_REACT_APP_SOLANA_RPC_URL in .env (never commit it). Falls back to the public devnet RPC. */
export const RPC_ENDPOINT: string =
  import.meta.env.VITE_REACT_APP_SOLANA_RPC_URL || 'https://api.devnet.solana.com';
