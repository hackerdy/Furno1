import { useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { Link } from 'react-router-dom';
import { ChevronDown, Copy, LayoutGrid, LogOut, History } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { FurnoButton } from './FurnoButton';
import { shortAddr } from '@/lib/format';

export const WalletButton = () => {
  const { publicKey, disconnect, connecting, wallet } = useWallet();
  const { setVisible } = useWalletModal();
  const { toast } = useToast();

  if (!publicKey) {
    return (
      <FurnoButton size="sm" variant="fire" onClick={() => setVisible(true)} disabled={connecting}>
        {connecting ? 'Lighting…' : 'Connect wallet'}
      </FurnoButton>
    );
  }

  const addr = publicKey.toBase58();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <FurnoButton size="sm" variant="ghost" className="pl-2 pr-3">
          {wallet?.adapter.icon ? (
            <img src={wallet.adapter.icon} alt="" className="h-6 w-6 rounded-full" />
          ) : (
            <span className="h-6 w-6 rounded-full fire-fill border-2 border-ink" />
          )}
          <span className="num text-sm">{shortAddr(addr)}</span>
          <ChevronDown className="h-4 w-4" />
        </FurnoButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-52 rounded-xl border-2 border-ink bg-card p-1.5 shadow-pop font-body"
      >
        <DropdownMenuItem
          className="rounded-lg cursor-pointer gap-2"
          onClick={() => {
            navigator.clipboard.writeText(addr);
            toast({ title: 'Address copied' });
          }}
        >
          <Copy className="h-4 w-4" /> Copy address
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="rounded-lg cursor-pointer gap-2">
          <Link to="/activity">
            <History className="h-4 w-4" /> My activity
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="rounded-lg cursor-pointer gap-2">
          <Link to="/dashboard">
            <LayoutGrid className="h-4 w-4" /> Dev dashboard
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-hairline" />
        <DropdownMenuItem
          className="rounded-lg cursor-pointer gap-2 text-destructive focus:text-destructive"
          onClick={() => disconnect()}
        >
          <LogOut className="h-4 w-4" /> Disconnect
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
