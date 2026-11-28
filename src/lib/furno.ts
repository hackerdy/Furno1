import { AnchorProvider, BN, Program } from '@coral-xyz/anchor';
import type { Wallet } from '@coral-xyz/anchor';
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  getMint,
} from '@solana/spl-token';
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, VersionedTransaction } from '@solana/web3.js';
import IDL from '../idl/furnoIDL.json';
import type {
  ActivityItem,
  BurnEvent,
  CreatePoolInput,
  MintInfo,
  PoolView,
  PositionView,
  SDKResult,
  TokenHolder,
  TokenStats,
} from './furnoTypes';

type AnyWallet = {
  publicKey: PublicKey;
  signTransaction: <T extends Transaction | VersionedTransaction>(tx: T) => Promise<T>;
  signAllTransactions: <T extends Transaction | VersionedTransaction>(txs: T[]) => Promise<T[]>;
};

const TEXT = new TextEncoder();
const FETCH_TIMEOUT_MS = 15000;

const big = (v: unknown): bigint => {
  try {
    return BigInt((v as { toString(): string }).toString());
  } catch {
    return 0n;
  }
};
const num = (v: unknown): number => {
  try {
    return Number((v as { toString(): string }).toString());
  } catch {
    return 0;
  }
};
const toBN = (v: bigint | number): BN => new BN(v.toString());
const errMsg = (e: unknown, fallback: string): string => (e instanceof Error && e.message ? e.message : fallback);

function withTimeout<T>(p: Promise<T>, ms = FETCH_TIMEOUT_MS): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Request timed out. Try again.')), ms)),
  ]);
}

export class FurnoSDK {
  private readonly connection: Connection;
  private readonly wallet: AnyWallet | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private readonly program: Program<any>;
  private readonly programId: PublicKey;

  constructor(connection: Connection, wallet: AnyWallet | null) {
    this.connection = connection;
    this.wallet = wallet;
    const readOnly: AnyWallet = {
      publicKey: Keypair.generate().publicKey,
      signTransaction: () => Promise.reject(new Error('Wallet not connected')),
      signAllTransactions: () => Promise.reject(new Error('Wallet not connected')),
    };
    const provider = new AnchorProvider(connection, (wallet ?? readOnly) as unknown as Wallet, {
      commitment: 'confirmed',
      preflightCommitment: 'confirmed',
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.program = new Program(IDL as any, provider);
    this.programId = this.program.programId;
  }

  get walletAddress(): string | null {
    return this.wallet ? this.wallet.publicKey.toBase58() : null;
  }

  // ───────────────────────── helpers ─────────────────────────

  private pda(seeds: (Buffer | Uint8Array)[]): PublicKey {
    return PublicKey.findProgramAddressSync(seeds, this.programId)[0];
  }

  private poolPda(poolId: bigint | number): PublicKey {
    return this.pda([Buffer.from('pool'), toBN(poolId).toArrayLike(Buffer, 'le', 8)]);
  }

  private globalPda(): PublicKey {
    return this.pda([Buffer.from('global')]);
  }

  private positionPda(pool: PublicKey, user: PublicKey): PublicKey {
    return this.pda([Buffer.from('position'), pool.toBuffer(), user.toBuffer()]);
  }

  private async tokenProgramOf(mint: PublicKey): Promise<PublicKey> {
    const info = await this.connection.getAccountInfo(mint, 'confirmed');
    if (!info) throw new Error('Mint account not found on devnet.');
    if (info.owner.equals(TOKEN_PROGRAM_ID) || info.owner.equals(TOKEN_2022_PROGRAM_ID)) return info.owner;
    throw new Error('That address is not an SPL Token or Token-2022 mint.');
  }

  private requireWallet(): AnyWallet {
    if (!this.wallet) throw new Error('Connect your wallet first.');
    return this.wallet;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private toPoolView(address: PublicKey, a: any): PoolView {
    return {
      address: address.toBase58(),
      poolId: num(a.poolId),
      creator: a.creator.toBase58(),
      mint: a.mint.toBase58(),
      vault: a.vault.toBase58(),
      tokenProgram: a.tokenProgram.toBase58(),
      decimals: Number(a.decimals),
      name: a.name,
      symbol: a.symbol,
      description: a.description,
      imageUri: a.imageUri,
      rewardBps: Number(a.rewardBps),
      totalDeposited: big(a.totalDeposited),
      rewardAvailable: big(a.rewardAvailable),
      pendingRewards: big(a.pendingRewards),
      totalBurned: big(a.totalBurned),
      totalClaimed: big(a.totalClaimed),
      minBurn: big(a.minBurn),
      maxBurnPerWallet: big(a.maxBurnPerWallet),
      startTime: num(a.startTime),
      endTime: num(a.endTime),
      participants: num(a.participants),
      burnCount: num(a.burnCount),
      isClosed: Boolean(a.isClosed),
      createdAt: num(a.createdAt),
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private toPositionView(address: PublicKey, a: any): PositionView {
    return {
      address: address.toBase58(),
      pool: a.pool.toBase58(),
      user: a.user.toBase58(),
      totalBurned: big(a.totalBurned),
      totalEarned: big(a.totalEarned),
      totalClaimed: big(a.totalClaimed),
      burnCount: num(a.burnCount),
      lastBurnAt: num(a.lastBurnAt),
    };
  }

  private isMissing(e: unknown): boolean {
    return e instanceof Error && /does not exist|could not find|Account does not exist/i.test(e.message);
  }

  // ───────────────────────── reads ─────────────────────────

  async fetchAllPools(): Promise<SDKResult<PoolView[]>> {
    try {
      const all = await withTimeout(this.program.account.pool.all());
      if (!all || all.length === 0) return { success: true, data: [] };
      const data = all.map((x) => this.toPoolView(x.publicKey, x.account)).sort((a, b) => b.createdAt - a.createdAt);
      return { success: true, data };
    } catch (e) {
      console.error('[furno] fetchAllPools', e);
      if (this.isMissing(e)) return { success: true, data: [] };
      return { success: false, error: errMsg(e, 'Failed to load pools') };
    }
  }

  async fetchPool(address: string): Promise<SDKResult<PoolView | null>> {
    try {
      let key: PublicKey;
      try {
        key = new PublicKey(address);
      } catch {
        return { success: true, data: null };
      }
      const acc = await this.program.account.pool.fetchNullable(key);
      if (!acc) return { success: true, data: null };
      return { success: true, data: this.toPoolView(key, acc) };
    } catch (e) {
      console.error('[furno] fetchPool', e);
      if (this.isMissing(e)) return { success: true, data: null };
      return { success: false, error: errMsg(e, 'Failed to load pool') };
    }
  }

  async fetchPoolPositions(pool: string): Promise<SDKResult<PositionView[]>> {
    try {
      const key = new PublicKey(pool);
      // `pool` is the first field after the 8-byte discriminator.
      const all = await withTimeout(
        this.program.account.userPosition.all([{ memcmp: { offset: 8, bytes: key.toBase58() } }]),
      );
      const data = all
        .map((x) => this.toPositionView(x.publicKey, x.account))
        .sort((a, b) => (a.totalBurned === b.totalBurned ? 0 : a.totalBurned > b.totalBurned ? -1 : 1));
      return { success: true, data };
    } catch (e) {
      console.error('[furno] fetchPoolPositions', e);
      if (this.isMissing(e)) return { success: true, data: [] };
      return { success: false, error: errMsg(e, 'Failed to load leaderboard') };
    }
  }

  async fetchPosition(pool: string, user: string): Promise<SDKResult<PositionView | null>> {
    try {
      const addr = this.positionPda(new PublicKey(pool), new PublicKey(user));
      const acc = await this.program.account.userPosition.fetchNullable(addr);
      if (!acc || acc.user.equals(PublicKey.default)) return { success: true, data: null };
      return { success: true, data: this.toPositionView(addr, acc) };
    } catch (e) {
      console.error('[furno] fetchPosition', e);
      if (this.isMissing(e)) return { success: true, data: null };
      return { success: false, error: errMsg(e, 'Failed to load position') };
    }
  }

  async fetchUserPositions(user: string): Promise<SDKResult<PositionView[]>> {
    try {
      const key = new PublicKey(user);
      // `user` follows `pool` (8 + 32).
      const all = await withTimeout(
        this.program.account.userPosition.all([{ memcmp: { offset: 40, bytes: key.toBase58() } }]),
      );
      return { success: true, data: all.map((x) => this.toPositionView(x.publicKey, x.account)) };
    } catch (e) {
      console.error('[furno] fetchUserPositions', e);
      if (this.isMissing(e)) return { success: true, data: [] };
      return { success: false, error: errMsg(e, 'Failed to load your positions') };
    }
  }

  /** Burn + claim history, parsed from `furno:*` program logs on each position account. */
  async fetchActivity(positions: PositionView[]): Promise<SDKResult<ActivityItem[]>> {
    try {
      const items: ActivityItem[] = [];
      for (const pos of positions) {
        const sigs = await this.connection.getSignaturesForAddress(new PublicKey(pos.address), { limit: 25 }, 'confirmed');
        const ok = sigs.filter((s) => !s.err);
        if (!ok.length) continue;
        const txs = await withTimeout(
          this.connection.getTransactions(
            ok.map((s) => s.signature),
            { maxSupportedTransactionVersion: 0, commitment: 'confirmed' },
          ),
        );
        txs.forEach((tx, i) => {
          if (!tx || tx.meta?.err) return;
          const timestamp = tx.blockTime ?? ok[i].blockTime ?? 0;
          for (const line of tx.meta?.logMessages ?? []) {
            const burn = line.match(/furno:burn:(\d+):(\d+)/);
            if (burn) {
              items.push({
                signature: ok[i].signature,
                pool: pos.pool,
                kind: 'burn',
                amount: BigInt(burn[1]),
                reward: BigInt(burn[2]),
                timestamp,
              });
              continue;
            }
            const claim = line.match(/furno:claim:(\d+)/);
            if (claim) {
              items.push({
                signature: ok[i].signature,
                pool: pos.pool,
                kind: 'claim',
                amount: BigInt(claim[1]),
                reward: 0n,
                timestamp,
              });
            }
          }
        });
      }
      items.sort((a, b) => b.timestamp - a.timestamp);
      return { success: true, data: items };
    } catch (e) {
      console.error('[furno] fetchActivity', e);
      return { success: false, error: errMsg(e, 'Failed to load history') };
    }
  }

  async fetchMintInfo(mint: string): Promise<SDKResult<MintInfo>> {
    try {
      const key = new PublicKey(mint);
      const tokenProgram = await this.tokenProgramOf(key);
      const m = await getMint(this.connection, key, 'confirmed', tokenProgram);
      return {
        success: true,
        data: { mint, decimals: m.decimals, tokenProgram: tokenProgram.toBase58(), supply: m.supply },
      };
    } catch (e) {
      console.error('[furno] fetchMintInfo', e);
      return { success: false, error: errMsg(e, 'Could not load that mint.') };
    }
  }

  /** Live supply, authorities and largest holders straight from the mint. */
  async fetchTokenStats(mint: string): Promise<SDKResult<TokenStats>> {
    try {
      const key = new PublicKey(mint);
      const tokenProgram = await this.tokenProgramOf(key);
      const m = await getMint(this.connection, key, 'confirmed', tokenProgram);

      let holders: TokenHolder[] = [];
      try {
        const largest = await withTimeout(this.connection.getTokenLargestAccounts(key, 'confirmed'));
        const accts = largest.value.slice(0, 10).filter((a) => BigInt(a.amount) > 0n);
        const infos = await this.connection.getMultipleParsedAccounts(
          accts.map((a) => a.address),
          { commitment: 'confirmed' },
        );
        holders = accts.map((a, i) => {
          const data = infos.value[i]?.data;
          const owner = data && 'parsed' in data ? (data.parsed?.info?.owner as string | undefined) : undefined;
          return { account: a.address.toBase58(), owner: owner ?? a.address.toBase58(), amount: BigInt(a.amount) };
        });
      } catch (e) {
        console.error('[furno] holders', e);
      }

      return {
        success: true,
        data: {
          mint,
          decimals: m.decimals,
          supply: m.supply,
          mintAuthority: m.mintAuthority ? m.mintAuthority.toBase58() : null,
          freezeAuthority: m.freezeAuthority ? m.freezeAuthority.toBase58() : null,
          holders,
        },
      };
    } catch (e) {
      console.error('[furno] fetchTokenStats', e);
      return { success: false, error: errMsg(e, 'Failed to load token stats') };
    }
  }

  /** Recent burns in a pool, parsed from `furno:burn` program logs (latest 100 pool transactions). */
  async fetchPoolBurnHistory(pool: string): Promise<SDKResult<BurnEvent[]>> {
    try {
      const sigs = await this.connection.getSignaturesForAddress(new PublicKey(pool), { limit: 100 }, 'confirmed');
      const ok = sigs.filter((s) => !s.err);
      const events: BurnEvent[] = [];
      for (let i = 0; i < ok.length; i += 25) {
        const chunk = ok.slice(i, i + 25);
        const txs = await withTimeout(
          this.connection.getTransactions(
            chunk.map((s) => s.signature),
            { maxSupportedTransactionVersion: 0, commitment: 'confirmed' },
          ),
        );
        txs.forEach((tx, j) => {
          if (!tx || tx.meta?.err) return;
          const timestamp = tx.blockTime ?? chunk[j].blockTime ?? 0;
          for (const line of tx.meta?.logMessages ?? []) {
            const burn = line.match(/furno:burn:(\d+):(\d+)/);
            if (burn) events.push({ signature: chunk[j].signature, amount: BigInt(burn[1]), timestamp });
          }
        });
      }
      events.sort((a, b) => a.timestamp - b.timestamp);
      return { success: true, data: events };
    } catch (e) {
      console.error('[furno] fetchPoolBurnHistory', e);
      return { success: false, error: errMsg(e, 'Failed to load burn history') };
    }
  }

  /** Missing token account = zero balance, not an error. */
  async fetchTokenBalance(user: string, mint: string): Promise<SDKResult<bigint>> {
    try {
      const mintKey = new PublicKey(mint);
      const owner = new PublicKey(user);
      const tokenProgram = await this.tokenProgramOf(mintKey);
      const ata = getAssociatedTokenAddressSync(mintKey, owner, true, tokenProgram);
      try {
        const bal = await this.connection.getTokenAccountBalance(ata, 'confirmed');
        return { success: true, data: BigInt(bal.value.amount) };
      } catch {
        return { success: true, data: 0n };
      }
    } catch (e) {
      console.error('[furno] fetchTokenBalance', e);
      return { success: false, error: errMsg(e, 'Failed to load balance') };
    }
  }

  // ───────────────────────── writes ─────────────────────────

  async createPool(input: CreatePoolInput): Promise<SDKResult<{ signature: string; pool: string }>> {
    try {
      const w = this.requireWallet();
      const mint = new PublicKey(input.mint);
      if (!input.name.trim()) return { success: false, error: 'Pool name required' };
      if (TEXT.encode(input.name).length > 32) return { success: false, error: 'Name too long (32 max)' };
      if (TEXT.encode(input.symbol).length > 10) return { success: false, error: 'Ticker too long (10 max)' };
      if (input.rewardBps < 0 || input.rewardBps > 100_000) return { success: false, error: 'Claim-back rate out of range' };

      const tokenProgram = await this.tokenProgramOf(mint);
      const global = await this.program.account.globalState.fetch(this.globalPda());
      const poolId = big(global.poolCount);
      const pool = this.poolPda(poolId);
      const vault = this.pda([Buffer.from('vault'), pool.toBuffer()]);
      const creatorToken = getAssociatedTokenAddressSync(mint, w.publicKey, true, tokenProgram);

      const signature = await this.program.methods
        .createPool(
          input.name.trim(),
          input.symbol.trim(),
          input.description.trim(),
          input.imageUri.trim(),
          input.rewardBps,
          toBN(input.depositAmount),
          toBN(input.minBurn),
          toBN(input.maxBurnPerWallet),
          toBN(input.startTime),
          toBN(input.endTime),
        )
        .accountsPartial({
          creator: w.publicKey,
          global: this.globalPda(),
          pool,
          mint,
          vault,
          creatorTokenAccount: creatorToken,
          tokenProgram,
          systemProgram: SystemProgram.programId,
        })
        .rpc({ skipPreflight: true, commitment: 'confirmed' });

      return { success: true, data: { signature, pool: pool.toBase58() } };
    } catch (e) {
      console.error('[furno] createPool', e);
      return { success: false, error: errMsg(e, 'Pool creation failed') };
    }
  }

  async topUp(poolAddress: string, amount: bigint): Promise<SDKResult<{ signature: string }>> {
    try {
      const w = this.requireWallet();
      if (amount <= 0n) return { success: false, error: 'Amount must be greater than zero' };
      const pool = new PublicKey(poolAddress);
      const acc = await this.program.account.pool.fetch(pool);
      const signature = await this.program.methods
        .topUp(toBN(amount))
        .accountsPartial({
          creator: w.publicKey,
          pool,
          mint: acc.mint,
          vault: acc.vault,
          creatorTokenAccount: getAssociatedTokenAddressSync(acc.mint, w.publicKey, true, acc.tokenProgram),
          tokenProgram: acc.tokenProgram,
        })
        .rpc({ skipPreflight: true, commitment: 'confirmed' });
      return { success: true, data: { signature } };
    } catch (e) {
      console.error('[furno] topUp', e);
      return { success: false, error: errMsg(e, 'Top up failed') };
    }
  }

  async burn(poolAddress: string, amount: bigint): Promise<SDKResult<{ signature: string }>> {
    try {
      const w = this.requireWallet();
      if (amount <= 0n) return { success: false, error: 'Amount must be greater than zero' };
      const pool = new PublicKey(poolAddress);
      const acc = await this.program.account.pool.fetch(pool);
      const signature = await this.program.methods
        .burn(toBN(amount))
        .accountsPartial({
          user: w.publicKey,
          pool,
          mint: acc.mint,
          userTokenAccount: getAssociatedTokenAddressSync(acc.mint, w.publicKey, true, acc.tokenProgram),
          position: this.positionPda(pool, w.publicKey),
          tokenProgram: acc.tokenProgram,
          systemProgram: SystemProgram.programId,
        })
        .rpc({ skipPreflight: true, commitment: 'confirmed' });
      return { success: true, data: { signature } };
    } catch (e) {
      console.error('[furno] burn', e);
      return { success: false, error: errMsg(e, 'Burn failed') };
    }
  }

  async claim(poolAddress: string): Promise<SDKResult<{ signature: string }>> {
    try {
      const w = this.requireWallet();
      const pool = new PublicKey(poolAddress);
      const acc = await this.program.account.pool.fetch(pool);
      const signature = await this.program.methods
        .claim()
        .accountsPartial({
          user: w.publicKey,
          pool,
          mint: acc.mint,
          vault: acc.vault,
          position: this.positionPda(pool, w.publicKey),
          userTokenAccount: getAssociatedTokenAddressSync(acc.mint, w.publicKey, true, acc.tokenProgram),
          tokenProgram: acc.tokenProgram,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc({ skipPreflight: true, commitment: 'confirmed' });
      return { success: true, data: { signature } };
    } catch (e) {
      console.error('[furno] claim', e);
      return { success: false, error: errMsg(e, 'Claim failed') };
    }
  }

  async closePool(poolAddress: string): Promise<SDKResult<{ signature: string }>> {
    try {
      const w = this.requireWallet();
      const pool = new PublicKey(poolAddress);
      const acc = await this.program.account.pool.fetch(pool);
      const signature = await this.program.methods
        .closePool()
        .accountsPartial({
          creator: w.publicKey,
          pool,
          mint: acc.mint,
          vault: acc.vault,
          creatorTokenAccount: getAssociatedTokenAddressSync(acc.mint, w.publicKey, true, acc.tokenProgram),
          tokenProgram: acc.tokenProgram,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc({ skipPreflight: true, commitment: 'confirmed' });
      return { success: true, data: { signature } };
    } catch (e) {
      console.error('[furno] closePool', e);
      return { success: false, error: errMsg(e, 'Close failed') };
    }
  }
}

export type { SDKResult };
