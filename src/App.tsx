import { useMemo } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Toaster } from '@/components/ui/toaster';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { PhantomWalletAdapter, SolflareWalletAdapter } from '@solana/wallet-adapter-wallets';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { Layout } from './components/Layout';
import { RPC_ENDPOINT, RPC_WS_ENDPOINT, rpcFetchMiddleware } from './lib/configAddress';
import Index from './pages/Index';
import Explore from './pages/Explore';
import PoolDetail from './pages/PoolDetail';
import CreatePool from './pages/CreatePool';
import Activity from './pages/Activity';
import Dashboard from './pages/Dashboard';
import Faucet from './pages/Faucet';
import NotFound from './pages/NotFound';

import '@solana/wallet-adapter-react-ui/styles.css';

const App = () => {
  const wallets = useMemo(() => [new PhantomWalletAdapter(), new SolflareWalletAdapter()], []);

  return (
    <ConnectionProvider
      endpoint={RPC_ENDPOINT}
      config={{ commitment: 'confirmed', wsEndpoint: RPC_WS_ENDPOINT, fetchMiddleware: rpcFetchMiddleware }}
    >
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Index />} />
              <Route path="/pools" element={<Explore />} />
              <Route path="/pool/:address" element={<PoolDetail />} />
              <Route path="/create" element={<CreatePool />} />
              <Route path="/activity" element={<Activity />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/faucet" element={<Faucet />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
          <Toaster />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
};

export default App;
