import React from 'react';
import {
  Bell,
  Check,
  Flame,
  CheckCircle2,
  UtensilsCrossed,
  XCircle,
  Ban,
  Clock,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type OrderStatus =
  | 'NEW'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY'
  | 'SERVED'
  | 'REJECTED'
  | 'CANCELLED';

interface StatusBadgeProps {
  status: OrderStatus | string;
  className?: string;
  showIcon?: boolean;
  size?: 'sm' | 'default' | 'lg';
}

const STATUS_CONFIG: Record<
  OrderStatus,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
    iconClass: string;
    dotClass: string;
  }
> = {
  // NEW = Blue
  NEW: {
    label: 'New Order',
    icon: Bell,
    badgeClass:
      'bg-status-new-bg text-status-new-foreground border-status-new-border dark:bg-status-new-bg/80',
    iconClass: 'text-status-new animate-bounce',
    dotClass: 'bg-status-new animate-ping',
  },
  // ACCEPTED = Indigo
  ACCEPTED: {
    label: 'Accepted',
    icon: Check,
    badgeClass:
      'bg-status-accepted-bg text-status-accepted-foreground border-status-accepted-border dark:bg-status-accepted-bg/80',
    iconClass: 'text-status-accepted',
    dotClass: 'bg-status-accepted',
  },
  // PREPARING = Amber
  PREPARING: {
    label: 'Preparing',
    icon: Flame,
    badgeClass:
      'bg-status-preparing-bg text-status-preparing-foreground border-status-preparing-border dark:bg-status-preparing-bg/80',
    iconClass: 'text-status-preparing animate-pulse',
    dotClass: 'bg-status-preparing animate-pulse',
  },
  // READY = Green
  READY: {
    label: 'Ready to Serve',
    icon: CheckCircle2,
    badgeClass:
      'bg-status-ready-bg text-status-ready-foreground border-status-ready-border dark:bg-status-ready-bg/80',
    iconClass: 'text-status-ready',
    dotClass: 'bg-status-ready',
  },
  // SERVED = Gray
  SERVED: {
    label: 'Served',
    icon: UtensilsCrossed,
    badgeClass:
      'bg-status-served-bg text-status-served-foreground border-status-served-border dark:bg-status-served-bg/80',
    iconClass: 'text-status-served',
    dotClass: 'bg-status-served',
  },
  // REJECTED = Danger / Red
  REJECTED: {
    label: 'Rejected',
    icon: XCircle,
    badgeClass:
      'bg-status-danger-bg text-status-danger-foreground border-status-danger-border dark:bg-status-danger-bg/80',
    iconClass: 'text-status-danger',
    dotClass: 'bg-status-danger',
  },
  // CANCELLED = Danger / Red
  CANCELLED: {
    label: 'Cancelled',
    icon: Ban,
    badgeClass:
      'bg-status-danger-bg text-status-danger-foreground border-status-danger-border dark:bg-status-danger-bg/80',
    iconClass: 'text-status-danger',
    dotClass: 'bg-status-danger',
  },
};

export function StatusBadge({
  status,
  className,
  showIcon = true,
  size = 'default',
}: StatusBadgeProps) {
  const normalized = (status?.toUpperCase() || 'NEW') as OrderStatus;
  const config = STATUS_CONFIG[normalized] || STATUS_CONFIG.NEW;
  const Icon = config.icon;

  const sizeClasses = {
    sm: 'text-[11px] px-2 py-0.5 gap-1',
    default: 'text-xs px-2.5 py-1 gap-1.5',
    lg: 'text-sm px-3.5 py-1.5 gap-2',
  }[size];

  const iconSizes = {
    sm: 'w-3 h-3',
    default: 'w-3.5 h-3.5',
    lg: 'w-4 h-4',
  }[size];

  return (
    <span
      role="status"
      aria-label={`Status: ${config.label}`}
      className={cn(
        'inline-flex items-center font-bold rounded-full border shadow-soft-xs transition-colors select-none',
        config.badgeClass,
        sizeClasses,
        className
      )}
    >
      {showIcon && <Icon className={cn(iconSizes, config.iconClass)} aria-hidden="true" />}
      <span>{config.label}</span>
    </span>
  );
}
