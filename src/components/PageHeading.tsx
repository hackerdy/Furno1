import type { ReactNode } from 'react';

interface PageHeadingProps {
  eyebrow: string;
  title: ReactNode;
  sub?: string;
  right?: ReactNode;
}

export const PageHeading = ({ eyebrow, title, sub, right }: PageHeadingProps) => (
  <div className="flex flex-col gap-6 pb-10 pt-12 md:flex-row md:items-end md:justify-between">
    <div className="flex flex-col gap-3">
      <span className="w-fit rounded-full border-2 border-ink bg-secondary px-3 py-0.5 text-xs font-bold uppercase tracking-widest">
        {eyebrow}
      </span>
      <h1 className="text-4xl font-extrabold leading-[1.05] md:text-6xl">{title}</h1>
      {sub && <p className="max-w-xl text-lg text-muted-foreground">{sub}</p>}
    </div>
    {right}
  </div>
);
