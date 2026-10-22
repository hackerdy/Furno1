import type { ReactNode } from 'react';
import { FlameMark } from './FlameMark';

interface EmptyStateProps {
  title: string;
  body?: string;
  action?: ReactNode;
}

export const EmptyState = ({ title, body, action }: EmptyStateProps) => (
  <div className="pop-card flex flex-col items-center gap-4 px-6 py-14 text-center">
    <div className="grid h-20 w-20 place-items-center rounded-full border-2 border-dashed border-ink bg-muted">
      <FlameMark className="h-10 w-9 opacity-60 grayscale" />
    </div>
    <h3 className="text-2xl font-extrabold">{title}</h3>
    {body && <p className="max-w-md text-muted-foreground">{body}</p>}
    {action}
  </div>
);
