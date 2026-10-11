import React from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export type ConnectionStatus = 'online' | 'reconnecting' | 'offline';

interface ConnectionIndicatorProps {
  status?: ConnectionStatus;
  isSocketConnected?: boolean;
  className?: string;
  showText?: boolean;
}

export function ConnectionIndicator({
  status,
  isSocketConnected,
  className,
  showText = false,
}: ConnectionIndicatorProps) {
  // If isSocketConnected boolean is passed, infer status
  const currentStatus: ConnectionStatus =
    status !== undefined
      ? status
      : isSocketConnected
      ? 'online'
      : 'offline';

  const config = {
    online: {
      label: 'Realtime Connected',
      dotClass: 'bg-emerald-500',
      pingClass: 'bg-emerald-400',
      textClass: 'text-emerald-700 dark:text-emerald-400',
      icon: Wifi,
    },
    reconnecting: {
      label: 'Reconnecting...',
      dotClass: 'bg-amber-500',
      pingClass: 'bg-amber-400',
      textClass: 'text-amber-700 dark:text-amber-400',
      icon: RefreshCw,
    },
    offline: {
      label: 'Disconnected (Polling Fallback)',
      dotClass: 'bg-rose-500',
      pingClass: 'hidden',
      textClass: 'text-rose-700 dark:text-rose-400',
      icon: WifiOff,
    },
  }[currentStatus];

  const Icon = config.icon;

  const content = (
    <div
      role="status"
      aria-label={config.label}
      className={cn(
        'inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold bg-muted/80 border border-border select-none shadow-soft-xs',
        className
      )}
    >
      <span className="relative flex h-2 w-2">
        {currentStatus !== 'offline' && (
          <span
            className={cn(
              'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
              config.pingClass
            )}
          />
        )}
        <span
          className={cn('relative inline-flex rounded-full h-2 w-2', config.dotClass)}
        />
      </span>

      {showText ? (
        <span className={cn('text-[11px] font-bold tracking-tight', config.textClass)}>
          {config.label}
        </span>
      ) : (
        <Icon className={cn('w-3.5 h-3.5', config.textClass)} />
      )}
    </div>
  );

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        <TooltipContent side="bottom">
          <p className="text-xs">{config.label}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
