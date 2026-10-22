import { useState } from 'react';
import { Slider } from '@/components/ui/slider';
import { FlameMark } from '../FlameMark';

/** Interactive explainer: how much you get back for what you burn. */
export const BurnCalculator = () => {
  const [amount, setAmount] = useState(2000);
  const [pct, setPct] = useState(100);
  const back = Math.floor((amount * pct) / 100);

  return (
    <div className="pop-card relative w-full max-w-md overflow-hidden p-6 shadow-pop-lg">
      <div className="mb-5 flex items-center justify-between">
        <span className="font-display text-lg font-extrabold">The furnace</span>
        <span className="rounded-full border-2 border-ink bg-muted px-2.5 py-0.5 text-xs font-bold">try it</span>
      </div>

      <div className="relative mb-6 grid h-40 place-items-center rounded-2xl border-2 border-ink bg-ink">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className="absolute bottom-6 h-2 w-2 rounded-full bg-secondary"
            style={{
              left: `${30 + i * 10}%`,
              animation: `rise ${1.6 + i * 0.3}s ease-out ${i * 0.35}s infinite`,
            }}
          />
        ))}
        <FlameMark className="h-24 w-20" animated />
      </div>

      <div className="flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className="flex justify-between text-sm font-medium">
            You burn
            <span className="num font-bold">{amount.toLocaleString()} $MEME</span>
          </span>
          <Slider value={[amount]} min={100} max={10000} step={100} onValueChange={([v]) => setAmount(v)} />
        </label>
        <label className="flex flex-col gap-2">
          <span className="flex justify-between text-sm font-medium">
            Dev's claim-back rate
            <span className="num font-bold">{pct}%</span>
          </span>
          <Slider value={[pct]} min={0} max={250} step={5} onValueChange={([v]) => setPct(v)} />
        </label>
      </div>

      <div className="mt-6 flex items-end justify-between rounded-2xl border-2 border-ink bg-secondary p-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider">You claim back</div>
          <div className="num text-3xl font-bold">{back.toLocaleString()}</div>
        </div>
        <div className="text-right text-xs font-medium">
          Supply shrinks by
          <div className="num text-base font-bold">{amount.toLocaleString()}</div>
        </div>
      </div>
    </div>
  );
};
