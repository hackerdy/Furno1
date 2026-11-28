import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { Keypair, SystemProgram, Transaction } from '@solana/web3.js';
import {
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
  getMinimumBalanceForRentExemptMint,
} from '@solana/spl-token';
import { Copy, ExternalLink } from 'lucide-react';
import { PageHeading } from '@/components/PageHeading';
import { ConnectGate } from '@/components/ConnectGate';
import { FurnoButton, furnoButton } from '@/components/FurnoButton';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { explorerTx } from '@/lib/format';

const DECIMALS = 9;

const FaucetInner = () => {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const { toast } = useToast();
  const [supply, setSupply] = useState('1000000');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ mint: string; signature: string } | null>(null);

  async function createToken() {
    if (!publicKey || !signTransaction) return;
    const whole = Number(supply);
    if (!Number.isFinite(whole) || whole <= 0 || whole > 1_000_000_000) {
      toast({ title: 'Invalid amount', description: 'Enter a supply between 1 and 1,000,000,000.', variant: 'destructive' });
      return;
    }
    setBusy(true);
    try {
      const mint = Keypair.generate();
      const rent = await getMinimumBalanceForRentExemptMint(connection);
      const ata = getAssociatedTokenAddressSync(mint.publicKey, publicKey);
      const amount = BigInt(Math.floor(whole)) * 10n ** BigInt(DECIMALS);

      const tx = new Transaction().add(
        SystemProgram.createAccount({
          fromPubkey: publicKey,
          newAccountPubkey: mint.publicKey,
          space: MINT_SIZE,
          lamports: rent,
          programId: TOKEN_PROGRAM_ID,
        }),
        createInitializeMint2Instruction(mint.publicKey, DECIMALS, publicKey, publicKey),
        createAssociatedTokenAccountIdempotentInstruction(publicKey, ata, publicKey, mint.publicKey),
        createMintToInstruction(mint.publicKey, ata, publicKey, amount),
      );

      const latest = await connection.getLatestBlockhash('finalized');
      tx.recentBlockhash = latest.blockhash;
      tx.feePayer = publicKey;
      tx.partialSign(mint);

      const signed = await signTransaction(tx);
      const raw = signed.serialize();
      const signature = await connection.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 });

      // Rebroadcast until confirmed or the blockhash expires.
      let landed = false;
      while (!landed) {
        const { value } = await connection.getSignatureStatuses([signature]);
        const status = value[0];
        if (status?.err) throw new Error('Transaction failed on-chain: ' + JSON.stringify(status.err));
        if (status && (status.confirmationStatus === 'confirmed' || status.confirmationStatus === 'finalized')) {
          landed = true;
          break;
        }
        const height = await connection.getBlockHeight('confirmed');
        if (height > latest.lastValidBlockHeight) {
          throw new Error('Transaction was dropped by the network. Please try again.');
        }
        await connection.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }).catch(() => undefined);
        await new Promise((r) => setTimeout(r, 1500));
      }

      setResult({ mint: mint.publicKey.toBase58(), signature });
      toast({ title: 'Test token created', description: `${whole.toLocaleString()} tokens minted to your wallet.` });
    } catch (e) {
      toast({
        title: 'Could not create token',
        description: e instanceof Error ? e.message : 'Unknown error',
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  }

  function copy(text: string) {
    navigator.clipboard.writeText(text);
    toast({ title: 'Copied to clipboard' });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="pop-card flex flex-col gap-5 p-6">
        <div>
          <h2 className="text-2xl font-extrabold">Mint a devnet token</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Creates a brand-new token with {DECIMALS} decimals and sends the whole supply to your wallet. You stay the
            mint authority. Costs a tiny amount of devnet SOL.
          </p>
        </div>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Supply
          <Input
            inputMode="numeric"
            value={supply}
            onChange={(e) => setSupply(e.target.value.replace(/[^\d]/g, ''))}
            className="num"
          />
        </label>
        <FurnoButton onClick={createToken} disabled={busy || !supply}>
          {busy ? 'Creating…' : 'Create test token'}
        </FurnoButton>
        <a
          href="https://faucet.solana.com"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground underline hover:text-primary"
        >
          Need devnet SOL first? <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="pop-card flex flex-col gap-5 bg-secondary p-6">
        <h2 className="text-2xl font-extrabold">Your token</h2>
        {result ? (
          <>
            <div className="flex flex-col gap-2">
              <span className="text-xs text-muted-foreground">Token address (mint)</span>
              <div className="flex items-center gap-2 rounded-xl border-2 border-ink bg-card p-3">
                <code className="num min-w-0 flex-1 break-all text-sm">{result.mint}</code>
                <button onClick={() => copy(result.mint)} aria-label="Copy address" className="shrink-0 hover:text-primary">
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to={`/create?mint=${result.mint}`} className={furnoButton()}>
                Create a pool with it
              </Link>
              <a href={explorerTx(result.signature)} target="_blank" rel="noreferrer" className={furnoButton({ variant: 'ghost' })}>
                View transaction
              </a>
            </div>
            <p className="text-sm text-muted-foreground">
              The Create pool page will open with this token prefilled. To burn in a pool, keep some tokens aside
              or use a second wallet, since pool funding comes from this same balance.
            </p>
          </>
        ) : (
          <p className="text-muted-foreground">Your new token address will appear here once it is created.</p>
        )}
      </div>
    </div>
  );
};

const Faucet = () => (
  <div className="container">
    <PageHeading eyebrow="Devnet" title="Test token faucet" sub="No token to test with? Make one in a single click." />
    <ConnectGate message="Connect your wallet to mint a test token.">
      <FaucetInner />
    </ConnectGate>
  </div>
);

export default Faucet;
