import * as anchor from "@coral-xyz/anchor";
import BN from "bn.js";
import { expect } from "chai";
import {
  AccountRole,
  address,
  appendTransactionMessageInstruction,
  createTransactionMessage,
  generateKeyPairSigner,
  getAddressCodec,
  getProgramDerivedAddress,
  lamports,
  setTransactionMessageFeePayerSigner,
  signTransactionMessageWithSigners,
} from "@solana/kit";
import type { Address } from "@solana/kit";
import { FailedTransactionMetadata, LiteSVM } from "litesvm";
import fs from "fs";
import path from "path";

type Signer = Awaited<ReturnType<typeof generateKeyPairSigner>>;

const TOKEN_PROGRAM = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const TOKEN_2022_PROGRAM = address("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
const ATA_PROGRAM = address("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const SYSTEM_PROGRAM = address("11111111111111111111111111111111");

describe("furno", () => {
  const repoRoot = process.cwd();
  const idl = JSON.parse(
    fs.readFileSync(path.resolve(repoRoot, "target/idl/workspace.json"), "utf8")
  ) as anchor.Idl;
  const coder = new anchor.BorshCoder(idl);
  const programAddress = address((idl as any).address);
  const addressCodec = getAddressCodec();
  const enc = (s: string) => new TextEncoder().encode(s);

  let svm: LiteSVM;
  let admin: Signer;
  let globalPda: Address;

  // ---------- helpers ----------
  const w = (a: Address) => ({ address: a, role: AccountRole.WRITABLE });
  const r = (a: Address) => ({ address: a, role: AccountRole.READONLY });
  const ws = (s: Signer) => ({ address: s.address, role: AccountRole.WRITABLE_SIGNER, signer: s });
  const rs = (s: Signer) => ({ address: s.address, role: AccountRole.READONLY_SIGNER, signer: s });

  async function buildTx(ix: any, payer: Signer) {
    const msg = appendTransactionMessageInstruction(
      ix,
      setTransactionMessageFeePayerSigner(payer, createTransactionMessage({ version: 0 }))
    );
    const withLifetime = svm.setTransactionMessageLifetimeUsingLatestBlockhash(msg as any);
    return signTransactionMessageWithSigners(withLifetime as any, { abortSignal: undefined } as any);
  }

  async function sendIx(ix: any, payer: Signer) {
    const tx = await buildTx(ix, payer);
    const res = svm.sendTransaction(tx as any);
    if (res instanceof FailedTransactionMetadata) {
      throw new Error(res.meta().prettyLogs());
    }
    if (typeof (svm as any).expireBlockhash === "function") (svm as any).expireBlockhash();
    return res;
  }

  async function expectFailure(ix: any, payer: Signer, includes: string) {
    const tx = await buildTx(ix, payer);
    const res = svm.simulateTransaction(tx as any);
    expect(res).to.be.instanceOf(FailedTransactionMetadata);
    const logs = (res as FailedTransactionMetadata).meta().logs().join("\n");
    expect(logs).to.include(includes);
  }

  function rawData(addr: Address): Buffer {
    const acc: any = svm.getAccount(addr);
    if (!acc || ("exists" in acc && !acc.exists)) throw new Error(`Missing account ${addr}`);
    return Buffer.from(acc.data);
  }

  function exists(addr: Address): boolean {
    const acc: any = svm.getAccount(addr);
    return !!acc && !("exists" in acc && !acc.exists);
  }

  function fetchAccount<T = any>(name: string, addr: Address): T {
    return coder.accounts.decode(name, rawData(addr)) as T;
  }

  function toAddressString(value: any): string {
    if (typeof value === "string") return value;
    if (value && typeof value.toBase58 === "function") return value.toBase58();
    if (value instanceof Uint8Array) return addressCodec.decode(value);
    throw new Error("Unable to decode address");
  }

  const tokenBalance = (a: Address) => rawData(a).readBigUInt64LE(64);
  const mintSupply = (a: Address) => rawData(a).readBigUInt64LE(36);

  function u64le(n: bigint | number): Buffer {
    const b = Buffer.alloc(8);
    b.writeBigUInt64LE(BigInt(n));
    return b;
  }

  async function createRawAccount(payer: Signer, newAcc: Signer, space: number, owner: Address) {
    const data = Buffer.concat([
      Buffer.from([0, 0, 0, 0]),
      u64le(10_000_000n),
      u64le(space),
      Buffer.from(addressCodec.encode(owner)),
    ]);
    await sendIx({ programAddress: SYSTEM_PROGRAM, accounts: [ws(payer), ws(newAcc)], data }, payer);
  }

  async function createMint(tokenProgram: Address, decimals: number, authority: Signer) {
    const mint = await generateKeyPairSigner();
    await createRawAccount(authority, mint, 82, tokenProgram);
    const data = Buffer.concat([
      Buffer.from([20, decimals]),
      Buffer.from(addressCodec.encode(authority.address)),
      Buffer.from([0]),
    ]);
    await sendIx({ programAddress: tokenProgram, accounts: [w(mint.address)], data }, authority);
    return mint.address;
  }

  async function createTokenAccount(tokenProgram: Address, mint: Address, owner: Signer) {
    const acc = await generateKeyPairSigner();
    await createRawAccount(owner, acc, 165, tokenProgram);
    const data = Buffer.concat([Buffer.from([18]), Buffer.from(addressCodec.encode(owner.address))]);
    await sendIx({ programAddress: tokenProgram, accounts: [w(acc.address), r(mint)], data }, owner);
    return acc.address;
  }

  async function mintTo(tokenProgram: Address, mint: Address, dest: Address, authority: Signer, amount: bigint) {
    const data = Buffer.concat([Buffer.from([7]), u64le(amount)]);
    await sendIx(
      { programAddress: tokenProgram, accounts: [w(mint), w(dest), rs(authority)], data },
      authority
    );
  }

  async function ataOf(owner: Address, mint: Address, tokenProgram: Address) {
    const [ata] = await getProgramDerivedAddress({
      programAddress: ATA_PROGRAM,
      seeds: [addressCodec.encode(owner), addressCodec.encode(tokenProgram), addressCodec.encode(mint)],
    });
    return ata;
  }

  async function poolPdaFor(id: bigint | number) {
    const [pda] = await getProgramDerivedAddress({
      programAddress,
      seeds: [enc("pool"), u64le(id)],
    });
    return pda;
  }

  async function vaultPdaFor(pool: Address) {
    const [pda] = await getProgramDerivedAddress({
      programAddress,
      seeds: [enc("vault"), addressCodec.encode(pool)],
    });
    return pda;
  }

  async function positionPdaFor(pool: Address, user: Address) {
    const [pda] = await getProgramDerivedAddress({
      programAddress,
      seeds: [enc("position"), addressCodec.encode(pool), addressCodec.encode(user)],
    });
    return pda;
  }

  async function newFunded() {
    const s = await generateKeyPairSigner();
    svm.airdrop(s.address, lamports(100n * 1_000_000_000n));
    return s;
  }

  function nowTs(): number {
    return Number(svm.getClock().unixTimestamp);
  }

  type PoolOpts = {
    name?: string;
    symbol?: string;
    description?: string;
    image_uri?: string;
    reward_bps?: number;
    deposit_amount?: bigint;
    min_burn?: bigint;
    max_burn_per_wallet?: bigint;
    start_time?: number;
    end_time?: number;
  };

  function createPoolData(o: PoolOpts) {
    return coder.instruction.encode("create_pool", {
      name: o.name ?? "Furno Pool",
      symbol: o.symbol ?? "FRN",
      description: o.description ?? "Burn to earn",
      image_uri: o.image_uri ?? "https://example.com/img.png",
      reward_bps: o.reward_bps ?? 5000,
      deposit_amount: new BN((o.deposit_amount ?? 1_000_000n).toString()),
      min_burn: new BN((o.min_burn ?? 0n).toString()),
      max_burn_per_wallet: new BN((o.max_burn_per_wallet ?? 0n).toString()),
      start_time: new BN(o.start_time ?? 0),
      end_time: new BN(o.end_time ?? 0),
    });
  }

  type Env = {
    creator: Signer;
    mint: Address;
    tokenProgram: Address;
    creatorToken: Address;
  };

  async function setupEnv(tokenProgram: Address = TOKEN_PROGRAM): Promise<Env> {
    const creator = await newFunded();
    const mint = await createMint(tokenProgram, 6, creator);
    const creatorToken = await createTokenAccount(tokenProgram, mint, creator);
    await mintTo(tokenProgram, mint, creatorToken, creator, 100_000_000n);
    return { creator, mint, tokenProgram, creatorToken };
  }

  async function createPoolIx(env: Env, o: PoolOpts) {
    const g: any = fetchAccount("GlobalState", globalPda);
    const id = BigInt(g.pool_count.toString());
    const pool = await poolPdaFor(id);
    const vault = await vaultPdaFor(pool);
    const ix = {
      programAddress,
      accounts: [
        ws(env.creator),
        w(globalPda),
        w(pool),
        r(env.mint),
        w(vault),
        w(env.creatorToken),
        r(env.tokenProgram),
        r(SYSTEM_PROGRAM),
      ],
      data: createPoolData(o),
    };
    return { ix, pool, vault, id };
  }

  async function createPool(env: Env, o: PoolOpts = {}) {
    const res = await createPoolIx(env, o);
    await sendIx(res.ix, env.creator);
    return res;
  }

  async function fundUser(env: Env, amount: bigint) {
    const user = await newFunded();
    const ut = await createTokenAccount(env.tokenProgram, env.mint, user);
    await mintTo(env.tokenProgram, env.mint, ut, env.creator, amount);
    return { user, ut };
  }

  async function burnIx(env: Env, pool: Address, user: Signer, ut: Address, amount: bigint) {
    const position = await positionPdaFor(pool, user.address);
    return {
      programAddress,
      accounts: [
        ws(user),
        w(pool),
        w(env.mint),
        w(ut),
        w(position),
        r(env.tokenProgram),
        r(SYSTEM_PROGRAM),
      ],
      data: coder.instruction.encode("burn", { amount: new BN(amount.toString()) }),
    };
  }

  async function claimIx(env: Env, pool: Address, vault: Address, user: Signer) {
    const position = await positionPdaFor(pool, user.address);
    const ata = await ataOf(user.address, env.mint, env.tokenProgram);
    return {
      ix: {
        programAddress,
        accounts: [
          ws(user),
          w(pool),
          r(env.mint),
          w(vault),
          w(position),
          w(ata),
          r(env.tokenProgram),
          r(ATA_PROGRAM),
          r(SYSTEM_PROGRAM),
        ],
        data: coder.instruction.encode("claim", {}),
      },
      ata,
    };
  }

  async function closeIx(env: Env, pool: Address, vault: Address, signer: Signer) {
    const ata = await ataOf(signer.address, env.mint, env.tokenProgram);
    return {
      ix: {
        programAddress,
        accounts: [
          ws(signer),
          w(pool),
          r(env.mint),
          w(vault),
          w(ata),
          r(env.tokenProgram),
          r(ATA_PROGRAM),
          r(SYSTEM_PROGRAM),
        ],
        data: coder.instruction.encode("close_pool", {}),
      },
      ata,
    };
  }

  function topUpIx(env: Env, pool: Address, vault: Address, signer: Signer, signerToken: Address, amount: bigint) {
    return {
      programAddress,
      accounts: [
        rs(signer),
        w(pool),
        r(env.mint),
        w(vault),
        w(signerToken),
        r(env.tokenProgram),
      ],
      data: coder.instruction.encode("top_up", { amount: new BN(amount.toString()) }),
    };
  }

  before(async () => {
    let base: any = new LiteSVM();
    if (typeof base.withDefaultPrograms === "function") base = base.withDefaultPrograms();
    svm = base
      .withSysvars()
      .withBuiltins()
      .withTransactionHistory(0n)
      .withLogBytesLimit(256n * 1024n);
    if (typeof (svm as any).withDefaultPrograms === "function") {
      svm = (svm as any).withDefaultPrograms();
    }
    svm.addProgramFromFile(programAddress, path.resolve(repoRoot, "target/deploy/workspace.so"));

    const clock = svm.getClock();
    clock.unixTimestamp = BigInt(Math.floor(Date.now() / 1000));
    svm.setClock(clock);

    admin = await newFunded();
    [globalPda] = await getProgramDerivedAddress({ programAddress, seeds: [enc("global")] });
  });

  // ---------- tests ----------
  it("initialize_config creates Config and GlobalState", async () => {
    const [configPda] = await getProgramDerivedAddress({
      programAddress,
      seeds: [enc("config"), addressCodec.encode(admin.address)],
    });
    await sendIx(
      {
        programAddress,
        accounts: [w(configPda), w(globalPda), ws(admin), r(SYSTEM_PROGRAM)],
        data: coder.instruction.encode("initialize_config", {}),
      },
      admin
    );
    const config: any = fetchAccount("Config", configPda);
    expect(config.is_active).to.equal(true);
    expect(toAddressString(config.authority)).to.equal(admin.address);
    const g: any = fetchAccount("GlobalState", globalPda);
    expect(toAddressString(g.authority)).to.equal(admin.address);
    expect(g.pool_count.toNumber()).to.equal(0);
  });

  it("initialize cannot recreate an existing GlobalState", async () => {
    await expectFailure(
      {
        programAddress,
        accounts: [w(globalPda), ws(admin), r(SYSTEM_PROGRAM)],
        data: coder.instruction.encode("initialize", {}),
      },
      admin,
      "already in use"
    );
  });

  it("create_pool (SPL Token) deposits rewards and stores pool data", async () => {
    const env = await setupEnv();
    const { pool, vault, id } = await createPool(env, { reward_bps: 5000, deposit_amount: 1_000_000n });
    const p: any = fetchAccount("Pool", pool);
    expect(p.pool_id.toString()).to.equal(id.toString());
    expect(toAddressString(p.creator)).to.equal(env.creator.address);
    expect(toAddressString(p.mint)).to.equal(env.mint);
    expect(toAddressString(p.vault)).to.equal(vault);
    expect(toAddressString(p.token_program)).to.equal(TOKEN_PROGRAM);
    expect(p.decimals).to.equal(6);
    expect(p.name).to.equal("Furno Pool");
    expect(p.reward_bps).to.equal(5000);
    expect(p.total_deposited.toString()).to.equal("1000000");
    expect(p.reward_available.toString()).to.equal("1000000");
    expect(p.is_closed).to.equal(false);
    expect(p.start_time.toNumber()).to.be.greaterThan(0);
    expect(tokenBalance(vault)).to.equal(1_000_000n);
    const g: any = fetchAccount("GlobalState", globalPda);
    expect(g.pool_count.toString()).to.equal((id + 1n).toString());
  });

  it("create_pool rejects invalid parameters", async () => {
    const env = await setupEnv();
    const cases: [PoolOpts, string][] = [
      [{ reward_bps: 100_001 }, "InvalidRewardBps"],
      [{ name: "x".repeat(33) }, "NameTooLong"],
      [{ symbol: "x".repeat(11) }, "SymbolTooLong"],
      [{ reward_bps: 100, deposit_amount: 0n }, "DepositRequired"],
      [{ end_time: nowTs() - 10 }, "InvalidTimeWindow"],
      [{ min_burn: 100n, max_burn_per_wallet: 50n }, "InvalidLimits"],
    ];
    for (const [opts, err] of cases) {
      const { ix } = await createPoolIx(env, opts);
      await expectFailure(ix, env.creator, err);
    }
  });

  it("top_up increases deposits; non-creator rejected", async () => {
    const env = await setupEnv();
    const { pool, vault } = await createPool(env, { deposit_amount: 1_000n });
    await sendIx(topUpIx(env, pool, vault, env.creator, env.creatorToken, 500n), env.creator);
    const p: any = fetchAccount("Pool", pool);
    expect(p.total_deposited.toString()).to.equal("1500");
    expect(p.reward_available.toString()).to.equal("1500");
    expect(tokenBalance(vault)).to.equal(1_500n);

    await expectFailure(topUpIx(env, pool, vault, env.creator, env.creatorToken, 0n), env.creator, "ZeroAmount");
    const { user, ut } = await fundUser(env, 1_000n);
    await expectFailure(topUpIx(env, pool, vault, user, ut, 100n), user, "Unauthorized");
  });

  it("burn destroys supply and accrues rewards", async () => {
    const env = await setupEnv();
    const { pool } = await createPool(env, { reward_bps: 5000, deposit_amount: 1_000_000n });
    const { user, ut } = await fundUser(env, 10_000n);
    const supplyBefore = mintSupply(env.mint);

    await sendIx(await burnIx(env, pool, user, ut, 1_000n), user);
    expect(mintSupply(env.mint)).to.equal(supplyBefore - 1_000n);
    expect(tokenBalance(ut)).to.equal(9_000n);

    let pos: any = fetchAccount("UserPosition", await positionPdaFor(pool, user.address));
    expect(toAddressString(pos.pool)).to.equal(pool);
    expect(toAddressString(pos.user)).to.equal(user.address);
    expect(pos.total_burned.toString()).to.equal("1000");
    expect(pos.total_earned.toString()).to.equal("500");
    expect(pos.burn_count.toString()).to.equal("1");

    await sendIx(await burnIx(env, pool, user, ut, 2_000n), user);
    pos = fetchAccount("UserPosition", await positionPdaFor(pool, user.address));
    expect(pos.total_earned.toString()).to.equal("1500");
    expect(pos.burn_count.toString()).to.equal("2");

    const p: any = fetchAccount("Pool", pool);
    expect(p.participants).to.equal(1);
    expect(p.burn_count.toString()).to.equal("2");
    expect(p.total_burned.toString()).to.equal("3000");
    expect(p.pending_rewards.toString()).to.equal("1500");
    expect(p.reward_available.toString()).to.equal("998500");
  });

  it("burn enforces amount, min burn, wallet limit and reward availability", async () => {
    const env = await setupEnv();
    const { pool } = await createPool(env, {
      reward_bps: 20_000,
      deposit_amount: 1_000n,
      min_burn: 100n,
      max_burn_per_wallet: 600n,
    });
    const { user, ut } = await fundUser(env, 10_000n);
    await expectFailure(await burnIx(env, pool, user, ut, 0n), user, "ZeroAmount");
    await expectFailure(await burnIx(env, pool, user, ut, 50n), user, "BelowMinBurn");
    await expectFailure(await burnIx(env, pool, user, ut, 700n), user, "WalletLimitExceeded");
    await sendIx(await burnIx(env, pool, user, ut, 400n), user);
    const other = await fundUser(env, 10_000n);
    await expectFailure(await burnIx(env, pool, other.user, other.ut, 500n), other.user, "InsufficientRewards");
  });

  it("burn respects start and end times", async () => {
    const env = await setupEnv();
    const now = nowTs();
    const future = await createPool(env, { start_time: now + 1000, end_time: now + 2000 });
    const { user, ut } = await fundUser(env, 10_000n);
    await expectFailure(await burnIx(env, future.pool, user, ut, 100n), user, "PoolNotStarted");

    const ending = await createPool(env, { end_time: now + 100 });
    await sendIx(await burnIx(env, ending.pool, user, ut, 100n), user);

    const clock = svm.getClock();
    const saved = clock.unixTimestamp;
    clock.unixTimestamp = saved + 500n;
    svm.setClock(clock);
    await expectFailure(await burnIx(env, ending.pool, user, ut, 100n), user, "PoolEnded");

    const { ix } = await claimIx(env, ending.pool, ending.vault, user);
    await sendIx(ix, user);

    const reset = svm.getClock();
    reset.unixTimestamp = saved;
    svm.setClock(reset);
  });

  it("claim transfers earned rewards and prevents double claim", async () => {
    const env = await setupEnv();
    const { pool, vault } = await createPool(env, { reward_bps: 5000, deposit_amount: 1_000_000n });
    const { user, ut } = await fundUser(env, 10_000n);
    await sendIx(await burnIx(env, pool, user, ut, 4_000n), user);

    const { ix, ata } = await claimIx(env, pool, vault, user);
    await sendIx(ix, user);
    expect(tokenBalance(ata)).to.equal(2_000n);
    expect(tokenBalance(vault)).to.equal(998_000n);

    const pos: any = fetchAccount("UserPosition", await positionPdaFor(pool, user.address));
    expect(pos.total_claimed.toString()).to.equal("2000");
    const p: any = fetchAccount("Pool", pool);
    expect(p.pending_rewards.toString()).to.equal("0");
    expect(p.total_claimed.toString()).to.equal("2000");

    await expectFailure((await claimIx(env, pool, vault, user)).ix, user, "NothingToClaim");
  });

  it("close_pool returns unreserved rewards; claims still work afterwards", async () => {
    const env = await setupEnv();
    const { pool, vault } = await createPool(env, { reward_bps: 10_000, deposit_amount: 10_000n });
    const { user, ut } = await fundUser(env, 10_000n);
    await sendIx(await burnIx(env, pool, user, ut, 3_000n), user);

    const outsider = await newFunded();
    await expectFailure((await closeIx(env, pool, vault, outsider)).ix, outsider, "Unauthorized");

    const { ix, ata } = await closeIx(env, pool, vault, env.creator);
    await sendIx(ix, env.creator);
    expect(tokenBalance(ata)).to.equal(7_000n);
    expect(tokenBalance(vault)).to.equal(3_000n);
    const p: any = fetchAccount("Pool", pool);
    expect(p.is_closed).to.equal(true);
    expect(p.reward_available.toString()).to.equal("0");

    await expectFailure(await burnIx(env, pool, user, ut, 100n), user, "PoolClosed");
    await expectFailure((await closeIx(env, pool, vault, env.creator)).ix, env.creator, "PoolClosed");
    await expectFailure(topUpIx(env, pool, vault, env.creator, env.creatorToken, 10n), env.creator, "PoolClosed");

    const claim = await claimIx(env, pool, vault, user);
    await sendIx(claim.ix, user);
    expect(tokenBalance(claim.ata)).to.equal(3_000n);
    expect(tokenBalance(vault)).to.equal(0n);
  });

  it("supports Token-2022 mints end to end", async () => {
    const env = await setupEnv(TOKEN_2022_PROGRAM);
    const { pool, vault } = await createPool(env, { reward_bps: 2500, deposit_amount: 50_000n });
    expect(exists(vault)).to.equal(true);
    expect(tokenBalance(vault)).to.equal(50_000n);
    const p: any = fetchAccount("Pool", pool);
    expect(toAddressString(p.token_program)).to.equal(TOKEN_2022_PROGRAM);

    const { user, ut } = await fundUser(env, 10_000n);
    const supplyBefore = mintSupply(env.mint);
    await sendIx(await burnIx(env, pool, user, ut, 8_000n), user);
    expect(mintSupply(env.mint)).to.equal(supplyBefore - 8_000n);

    const { ix, ata } = await claimIx(env, pool, vault, user);
    await sendIx(ix, user);
    expect(tokenBalance(ata)).to.equal(2_000n);
  });
});
