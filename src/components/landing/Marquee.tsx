import { FlameMark } from '../FlameMark';

const WORDS = ['burn', 'claim', 'repeat', 'shrink the supply', 'get paid to burn', 'no trust me bro'];

export const Marquee = () => {
  const items = [...WORDS, ...WORDS];
  return (
    <div className="-rotate-1 overflow-hidden border-y-2 border-ink bg-primary py-3 text-primary-foreground">
      <div className="marquee-track flex w-max items-center gap-8">
        {[...items, ...items].map((w, i) => (
          <span key={i} className="flex items-center gap-8 font-display text-2xl font-extrabold uppercase tracking-tight">
            {w}
            <FlameMark className="h-6 w-5" />
          </span>
        ))}
      </div>
    </div>
  );
};
