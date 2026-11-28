/** Normalized, UI-friendly views of Furno on-chain accounts. Raw token amounts are bigint (base units). */

export interface PoolView {
  address: string;
  poolId: number;
  creator: string;
  mint: string;
  vault: string;
  tokenProgram: string;
  decimals: number;
  name: string;
  symbol: string;
  description: string;
  imageUri: string;
  /** Reward rate in basis points. 10_000 = 100% back. */
  rewardBps: number;
  totalDeposited: bigint;
  /** Unreserved rewards still available for new burns. */
  rewardAvailable: bigint;
  /** Rewards earned by burners but not yet claimed. */
  pendingRewards: bigint;
  totalBurned: bigint;
  totalClaimed: bigint;
  minBurn: bigint;
  /** 0 = unlimited */
  maxBurnPerWallet: bigint;
  /** unix seconds */
  startTime: number;
  /** unix seconds, 0 = no end */
  endTime: number;
  participants: number;
  burnCount: number;
  isClosed: boolean;
  createdAt: number;
}

export interface PositionView {
  address: string;
  pool: string;
  user: string;
  totalBurned: bigint;
  totalEarned: bigint;
  totalClaimed: bigint;
  burnCount: number;
  lastBurnAt: number;
}

export interface ActivityItem {
  signature: string;
  pool: string;
  kind: 'burn' | 'claim';
  amount: bigint;
  reward: bigint;
  timestamp: number;
}

export interface MintInfo {
  mint: string;
  decimals: number;
  tokenProgram: string;
  supply: bigint;
}

export interface TokenHolder {
  /** Token account address */
  account: string;
  /** Wallet that owns the token account */
  owner: string;
  amount: bigint;
}

export interface TokenStats {
  mint: string;
  decimals: number;
  supply: bigint;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  holders: TokenHolder[];
}

export interface BurnEvent {
  signature: string;
  amount: bigint;
  /** unix seconds */
  timestamp: number;
}

export interface CreatePoolInput {
  mint: string;
  name: string;
  symbol: string;
  description: string;
  imageUri: string;
  rewardBps: number;
  depositAmount: bigint;
  minBurn: bigint;
  maxBurnPerWallet: bigint;
  startTime: number;
  endTime: number;
}

export interface SDKResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export type PoolStatus = 'upcoming' | 'live' | 'ended' | 'closed' | 'depleted';
