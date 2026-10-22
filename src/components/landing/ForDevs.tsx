import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { furnoButton } from '../FurnoButton';

const RULES = [
  ['Claim-back rate', 'Anywhere from 0% (pure burn) to 1000%.'],
  ['Start & end time', 'Open the furnace now or schedule a burn event.'],
  ['Minimum burn', 'Stop dust burns from clogging the leaderboard.'],
  ['Max per wallet', 'Spread the rewards across your community.'],
  ['Top up anytime', 'Add more rewards to keep the fire going.'],
  ['Close & withdraw', 'Unreserved rewards return to you. Earned rewards stay claimable.'],
];

export const ForDevs = () => (
  <section className="border-y-2 border-ink bg-ink py-24 text-background">
    <div className="container grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
      <div className="flex flex-col gap-5">
        <span className="text-sm font-bold uppercase tracking-widest text-secondary">For devs</span>
        <h2 className="text-4xl font-extrabold leading-[1.05] md:text-5xl">
          Your burn, <span className="text-secondary">your rules.</span>
        </h2>
        <p className="max-w-md text-lg text-background/70">
          Turn a boring burn announcement into a week-long community event. Every burn is public, every reward is
          on-chain, and nobody has to take your word for it.
        </p>
        <Link to="/create" className={furnoButton({ variant: 'yolk', size: 'lg', className: 'w-fit' })}>
          Create a pool
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {RULES.map(([t, d]) => (
          <li key={t} className="flex gap-3 rounded-2xl border-2 border-background/20 p-4">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-secondary text-ink">
              <Check className="h-4 w-4" strokeWidth={3} />
            </span>
            <div>
              <div className="font-display text-lg font-bold">{t}</div>
              <div className="text-sm text-background/65">{d}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
