import type { ReactNode } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { FurnoButton } from './FurnoButton';
import { EmptyState } from './EmptyState';

/** Renders children only when a wallet is connected. */
export const ConnectGate = ({ children, message }: { children: ReactNode; message: string }) => {
  const { publicKey } = useWallet();
  const { setVisible } = useWalletModal();

  if (!publicKey) {
    return (
      <EmptyState
        title="No wallet, no fire"
        body={message}
        action={<FurnoButton onClick={() => setVisible(true)}>Connect wallet</FurnoButton>}
      />
    );
  }
  return <>{children}</>;
};
