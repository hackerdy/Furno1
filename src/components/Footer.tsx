import { Link } from 'react-router-dom';
import { Logo } from './FlameMark';

export const Footer = () => (
  <footer className="mt-24 border-t-2 border-ink bg-card">
    <div className="container flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
      <div className="flex flex-col gap-2">
        <Logo />
        <p className="max-w-sm text-sm text-muted-foreground">
          Community-powered burns on Solana. Don't just watch the supply shrink — light the match.
        </p>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
        <Link to="/pools" className="hover:text-primary">Explore</Link>
        <Link to="/create" className="hover:text-primary">Create pool</Link>
        <Link to="/activity" className="hover:text-primary">My burns</Link>
        <Link to="/dashboard" className="hover:text-primary">Dashboard</Link>
      </div>
      <p className="text-xs text-muted-foreground">Running on Solana devnet</p>
    </div>
  </footer>
);
