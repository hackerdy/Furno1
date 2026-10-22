import { useState } from 'react';
import { cn } from '@/lib/utils';

interface TokenAvatarProps {
  imageUri?: string;
  symbol: string;
  className?: string;
}

/** Token image with a punchy initials fallback. */
export const TokenAvatar = ({ imageUri, symbol, className }: TokenAvatarProps) => {
  const [broken, setBroken] = useState(false);
  const showImg = imageUri && !broken;

  return (
    <div
      className={cn(
        'grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink bg-secondary font-display font-extrabold',
        className,
      )}
    >
      {showImg ? (
        <img src={imageUri} alt={symbol} className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        <span className="text-[0.9em]">{symbol.replace('$', '').slice(0, 2).toUpperCase() || '??'}</span>
      )}
    </div>
  );
};
