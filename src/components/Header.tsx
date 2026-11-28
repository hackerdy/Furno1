import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { Logo } from './FlameMark';
import { WalletButton } from './WalletButton';

const NAV = [
  { to: '/pools', label: 'Explore' },
  { to: '/create', label: 'Create pool' },
  { to: '/activity', label: 'My burns' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/faucet', label: 'Test token' },
];

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
    isActive ? 'bg-ink text-background' : 'text-foreground/75 hover:text-foreground hover:bg-muted',
  );

export const Header = () => {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-background/95">
      <div className="container flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link to="/" aria-label="Furno home">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className={navClass}>
                {n.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <WalletButton />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                className="grid h-9 w-9 place-items-center rounded-full border-2 border-ink bg-card shadow-pop-sm md:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 border-l-2 border-ink bg-background">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <Logo className="mb-8" />
              <nav className="flex flex-col gap-2">
                {NAV.map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'rounded-xl border-2 border-ink px-4 py-3 font-display text-lg font-bold',
                        isActive ? 'bg-secondary shadow-pop-sm' : 'bg-card',
                      )
                    }
                  >
                    {n.label}
                  </NavLink>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};
