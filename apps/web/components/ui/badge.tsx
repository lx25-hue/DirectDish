import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-primary text-primary-foreground hover:bg-primary/80',
        secondary:
          'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
        destructive:
          'border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80',
        outline: 'text-foreground border-border',
        // Semantic status badge variants
        statusNew:
          'border-status-new-border bg-status-new-bg text-status-new-foreground',
        statusAccepted:
          'border-status-accepted-border bg-status-accepted-bg text-status-accepted-foreground',
        statusPreparing:
          'border-status-preparing-border bg-status-preparing-bg text-status-preparing-foreground',
        statusReady:
          'border-status-ready-border bg-status-ready-bg text-status-ready-foreground',
        statusServed:
          'border-status-served-border bg-status-served-bg text-status-served-foreground',
        statusDanger:
          'border-status-danger-border bg-status-danger-bg text-status-danger-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
