import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { PageHeading } from '@/components/PageHeading';
import { ConnectGate } from '@/components/ConnectGate';
import { EmptyState } from '@/components/EmptyState';
import { DevPoolRow } from '@/components/dashboard/DevPoolRow';
import { furnoButton } from '@/components/FurnoButton';
import { useFurnoSdk, usePools } from '@/hooks/useFurno';

const DashboardInner = () => {
  const sdk = useFurnoSdk();
  const { data, loading, refresh } = usePools();
  const mine = (data ?? []).filter((p) => p.creator === sdk.walletAddress).sort((a, b) => b.createdAt - a.createdAt);

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-4">
        {[0, 1].map((i) => (
          <div key={i} className="h-44 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    );
  }

  if (!mine.length) {
    return (
      <EmptyState
        title="No pools yet"
        body="Pools you create with this wallet show up here so you can top them up or close them."
        action={
          <Link to="/create" className={furnoButton()}>
            Create your first pool
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {mine.map((p) => (
        <DevPoolRow key={p.address} pool={p} onDone={refresh} />
      ))}
    </div>
  );
};

const Dashboard = () => (
  <div className="container">
    <PageHeading
      eyebrow="Dev dashboard"
      title="Your furnaces"
      sub="Top up rewards, watch the burns roll in, close out when you're done."
      right={
        <Link to="/create" className={furnoButton({ variant: 'yolk' })}>
          <Plus className="h-5 w-5" /> New pool
        </Link>
      }
    />
    <ConnectGate message="Connect the wallet you used to create your pools.">
      <DashboardInner />
    </ConnectGate>
  </div>
);

export default Dashboard;
