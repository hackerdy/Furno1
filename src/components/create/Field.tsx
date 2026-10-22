import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
}

export const Field = ({ label, hint, error, children, className }: FieldProps) => (
  <label className={cn('flex flex-col gap-1.5', className)}>
    <span className="text-sm font-bold">{label}</span>
    {children}
    {error ? (
      <span className="text-xs font-medium text-destructive">{error}</span>
    ) : hint ? (
      <span className="text-xs text-muted-foreground">{hint}</span>
    ) : null}
  </label>
);

export const inputClass =
  'h-12 w-full rounded-xl border-2 border-ink bg-background px-4 text-base outline-none placeholder:text-muted-foreground/60 focus:ring-4 focus:ring-ring/25';
