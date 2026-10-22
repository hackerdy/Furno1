import type { PoolView } from '@/lib/furnoTypes';
import { explorerAccount, formatAmount, formatDate, shortAddr } from '@/lib/format';

export const PoolRules = ({ pool }: { pool: PoolView }) => {
  const rows: [string, React.ReactNode][] = [
    ['Minimum burn', pool.minBurn > 0n ? <span className="num">{formatAmount(pool.minBurn, pool.decimals)}</span> : 'None'],
    [
      'Max per wallet',
      pool.maxBurnPerWallet > 0n ? <span className="num">{formatAmount(pool.maxBurnPerWallet, pool.decimals)}</span> : 'Unlimited',
    ],
    ['Starts', formatDate(pool.startTime)],
    ['Ends', pool.endTime ? formatDate(pool.endTime) : 'No end date'],
    [
      'Token mint',
      <a href={explorerAccount(pool.mint)} target="_blank" rel="noreferrer" className="num hover:text-primary">
        {shortAddr(pool.mint, 5)}
      </a>,
    ],
    [
      'Created by',
      <a href={explorerAccount(pool.creator)} target="_blank" rel="noreferrer" className="num hover:text-primary">
        {shortAddr(pool.creator, 5)}
      </a>,
    ],
  ];

  return (
    <div className="pop-card p-5">
      <h3 className="mb-3 text-xl font-extrabold">Pool rules</h3>
      <dl className="divide-y-2 divide-dashed divide-hairline">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
