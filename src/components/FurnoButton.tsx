import { forwardRef } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const furnoButton = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-display font-bold tracking-tight border-2 border-ink rounded-full transition-[transform,box-shadow,background-color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/30 disabled:opacity-50 disabled:pointer-events-none active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
  {
    variants: {
      variant: {
        fire: 'bg-primary text-primary-foreground shadow-pop hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-pop-lg',
        yolk: 'bg-secondary text-secondary-foreground shadow-pop hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-pop-lg',
        ink: 'bg-ink text-background shadow-pop-sm hover:bg-foreground/85',
        ghost: 'bg-card text-foreground shadow-pop-sm hover:bg-muted',
        danger: 'bg-destructive text-destructive-foreground shadow-pop hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-pop-lg',
      },
      size: {
        sm: 'h-9 px-4 text-sm',
        md: 'h-11 px-6 text-base',
        lg: 'h-14 px-8 text-lg',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: { variant: 'fire', size: 'md' },
  },
);

export interface FurnoButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof furnoButton> {
  asChild?: boolean;
}

export const FurnoButton = forwardRef<HTMLButtonElement, FurnoButtonProps>(
  ({ className, variant, size, asChild, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return <Comp ref={ref} className={cn(furnoButton({ variant, size }), className)} {...props} />;
  },
);
FurnoButton.displayName = 'FurnoButton';
