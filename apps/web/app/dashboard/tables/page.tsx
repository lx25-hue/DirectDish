'use client';

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  ChevronRight,
  LayoutGrid,
  RefreshCw,
  WifiOff,
  Utensils,
  CircleDot,
  AlertTriangle,
  ShieldCheck,
  User,
  Phone,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import {
  LiveTableData,
  LiveTableOrder,
  fetchLiveTables,
  closeTableSession,
  updateStaffOrderStatus,
} from '@/lib/staff-api';
import { getStaffSocket, disconnectStaffSocket } from '@/lib/staff-socket';
import { subscribeRealtimeEvent } from '@/lib/realtime-channel';
import { Money } from '@/components/ui-kit/Money';
import { EmptyState } from '@/components/ui-kit/EmptyState';
import { ErrorState } from '@/components/ui-kit/ErrorState';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

// ─── Status config ──────────────────────────────────────────────────────────

type OrderStatus = 'NEW' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'REJECTED';

const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; dot: string; text: string }
> = {
  NEW: { label: 'New', dot: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400' },
  ACCEPTED: { label: 'Accepted', dot: 'bg-indigo-500', text: 'text-indigo-600 dark:text-indigo-400' },
  PREPARING: { label: 'Preparing', dot: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
  READY: { label: 'Ready', dot: 'bg-green-500', text: 'text-green-600 dark:text-green-400' },
  SERVED: { label: 'Served', dot: 'bg-slate-400', text: 'text-slate-500 dark:text-slate-400' },
  REJECTED: { label: 'Rejected', dot: 'bg-red-500', text: 'text-red-600 dark:text-red-400' },
};

function getConfig(status: string) {
  return STATUS_CONFIG[status as OrderStatus] ?? STATUS_CONFIG.NEW;
}

// ─── Time helper ────────────────────────────────────────────────────────────

function elapsedText(isoDate: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

// ─── Status Dot ─────────────────────────────────────────────────────────────

function StatusDot({ status }: { status: string }) {
  const cfg = getConfig(status);
  return (
    <span
      role="status"
      className={cn('inline-block w-2.5 h-2.5 rounded-full flex-shrink-0', cfg.dot)}
      title={cfg.label}
    >
      <span className="sr-only">Order status: {cfg.label}</span>
    </span>
  );
}

// ─── Loading skeleton ────────────────────────────────────────────────────────

function TableGridSkeleton() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-border bg-card p-4 animate-pulse min-h-[140px]"
        >
          <div className="h-4 w-16 bg-muted rounded mb-3" />
          <div className="h-3 w-24 bg-muted rounded mb-2" />
          <div className="h-3 w-20 bg-muted rounded" />
        </div>
      ))}
    </div>
  );
}

// ─── Table Card ─────────────────────────────────────────────────────────────

interface TableCardProps {
  table: LiveTableData;
  onClick: () => void;
}

function TableCard({ table, onClick }: TableCardProps) {
  const hasReady = table.orders.some((o) => o.status === 'READY');
  const isOccupied = (table.isOccupied || table.orders.length > 0) && table.orders.length > 0;

  const primaryOrder = table.orders[0];
  const dinerName = table.orders.find((o) => o.customerName)?.customerName;
  const dinerPhone = table.orders.find((o) => o.customerPhone)?.customerPhone;
  const orderCodes = table.orders.map((o) => o.orderNo).filter(Boolean).join(', ');

  return (
    <motion.button
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      whileHover={{ y: -2, transition: { duration: 0.15 } }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={cn(
        'relative w-full text-left rounded-2xl border p-4 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 min-h-[148px] flex flex-col justify-between',
        isOccupied
          ? 'bg-card border-border shadow-soft-sm hover:shadow-soft-md'
          : 'bg-muted/40 border-dashed border-border/60 hover:bg-muted/70',
        hasReady && 'ring-2 ring-green-400 dark:ring-green-500'
      )}
    >
      {/* READY pulse ring */}
      {hasReady && (
        <span className="absolute inset-0 rounded-2xl ring-2 ring-green-400 dark:ring-green-500 animate-pulse pointer-events-none" />
      )}

      {/* Header row */}
      <div className="flex items-start justify-between mb-1.5">
        <span className="font-black text-sm sm:text-base text-foreground leading-tight">
          {table.tableNumber}
        </span>
        {isOccupied ? (
          table.orders.every((o) => o.status === 'SERVED') ? (
            <Badge
              variant="secondary"
              className="text-[10px] px-1.5 py-0.5 h-auto bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold"
            >
              Served · Dining
            </Badge>
          ) : (
            <Badge
              variant="secondary"
              className="text-[10px] px-1.5 py-0.5 h-auto bg-primary/10 text-primary border-0 font-bold"
            >
              Active Order
            </Badge>
          )
        ) : (
          <Badge
            variant="outline"
            className="text-[10px] px-2 py-0.5 h-auto text-muted-foreground border-dashed font-bold"
          >
            Free
          </Badge>
        )}
      </div>

      {isOccupied ? (
        <div className="flex-1 flex flex-col justify-between space-y-2 mt-1">
          {/* Order Code & Status Dots */}
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-mono font-bold bg-muted px-2 py-0.5 rounded-lg border border-border text-foreground">
              Order Code: {orderCodes || primaryOrder?.orderNo || '—'}
            </span>
            <div className="flex items-center gap-1">
              {table.orders.map((o) => (
                <StatusDot key={o.id} status={o.status} />
              ))}
            </div>
          </div>

          {/* Diner Name & Phone Number */}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/60 px-2 py-1 rounded-lg border border-border/70 min-w-0">
            <User className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="font-bold text-foreground truncate">
              {dinerName || 'Diner'}
            </span>
            {dinerPhone && (
              <span className="font-mono text-muted-foreground truncate">
                • {dinerPhone}
              </span>
            )}
          </div>

          {/* Order Price */}
          <div className="mt-auto pt-1.5 border-t border-border/60 flex items-center justify-between">
            <span className="text-[10px] font-bold text-muted-foreground uppercase">
              Order Price
            </span>
            <span className="text-sm sm:text-base font-black text-foreground">
              <Money paise={table.estimatedTotal} />
            </span>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground/40 mt-1 py-3">
          <Utensils className="w-6 h-6 mb-1 opacity-50" />
          <span className="text-[11px] font-bold uppercase tracking-wider">Blank · Free</span>
        </div>
      )}

      {/* Tap hint */}
      {isOccupied && (
        <ChevronRight className="absolute bottom-2.5 right-2 w-3.5 h-3.5 text-muted-foreground/30" />
      )}
    </motion.button>
  );
}

// ─── Order row inside detail sheet ──────────────────────────────────────────

interface OrderRowProps {
  order: LiveTableOrder;
  canManage: boolean;
  onMarkServed: (id: string) => void;
  onCancel: (id: string) => void;
  isUpdating: boolean;
}

function OrderRow({ order, canManage, onMarkServed, onCancel, isUpdating }: OrderRowProps) {
  const cfg = getConfig(order.status);
  const canServe = order.status === 'READY';
  const canCancel = canManage && order.status === 'NEW';

  return (
    <div className="flex flex-col gap-2 p-3 rounded-xl bg-muted/40 border border-border/50">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <StatusDot status={order.status} />
          <span className="text-sm font-semibold text-foreground">#{order.orderNo}</span>
          <span className={cn('text-xs font-medium', cfg.text)}>{cfg.label}</span>
        </div>
        <span className="text-xs text-muted-foreground">
          {order.itemsCount} item{order.itemsCount !== 1 ? 's' : ''}
          {' · '}
          <Money paise={order.total} />
        </span>
      </div>

      {(order.customerName || order.customerPhone) && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-background/70 px-2 py-0.5 rounded-md border border-border/50">
          <User className="w-3 h-3 text-primary shrink-0" />
          <span className="font-semibold text-foreground truncate">{order.customerName || 'Guest'}</span>
          {order.customerPhone && (
            <>
              <span>•</span>
              <Phone className="w-2.5 h-2.5 shrink-0" />
              <span className="font-mono">{order.customerPhone}</span>
            </>
          )}
        </div>
      )}

      {(canServe || canCancel) && (
        <div className="flex gap-2">
          {canServe && (
            <Button
              size="sm"
              className="flex-1 h-8 text-xs gap-1"
              disabled={isUpdating}
              onClick={() => onMarkServed(order.id)}
            >
              <CheckCircle2 className="w-3 h-3" />
              Mark Served
            </Button>
          )}
          {canCancel && (
            <Button
              size="sm"
              variant="outline"
              className="flex-1 h-8 text-xs gap-1 text-destructive border-destructive/30 hover:bg-destructive/10"
              disabled={isUpdating}
              onClick={() => onCancel(order.id)}
            >
              <XCircle className="w-3 h-3" />
              Cancel
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main page ──────────────────────────────────────────────────────────────

type FilterChip = 'all' | 'occupied' | 'free' | 'ready';

export default function DashboardTablesPage() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<FilterChip>('all');
  const [selectedTable, setSelectedTable] = useState<LiveTableData | null>(null);
  const [isSocketConnected, setIsSocketConnected] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [closingSessionId, setClosingSessionId] = useState<string | null>(null);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);

  const canManage = user?.role === 'OWNER' || user?.role === 'MANAGER';

  // ── Fetch tables ──
  const {
    data: tables = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<LiveTableData[]>({
    queryKey: ['live-tables'],
    queryFn: () => fetchLiveTables(token ?? ''),
    enabled: !!token,
    refetchInterval: 5000,
    staleTime: 2000,
  });

  // ── Socket.IO realtime ──
  useEffect(() => {
    if (!token) return;
    const socket = getStaffSocket(token);

    const onConnect = () => setIsSocketConnected(true);
    const onDisconnect = () => setIsSocketConnected(false);

    const onOrderUpdate = () => {
      queryClient.invalidateQueries({ queryKey: ['live-tables'] });
    };
    const onSessionUpdate = () => {
      queryClient.invalidateQueries({ queryKey: ['live-tables'] });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('order.updated', onOrderUpdate);
    socket.on('order.created', onOrderUpdate);
    socket.on('session.updated', onSessionUpdate);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('order.updated', onOrderUpdate);
      socket.off('order.created', onOrderUpdate);
      socket.off('session.updated', onSessionUpdate);
    };
  }, [token, queryClient]);

  // Universal cross-terminal realtime sync for Floor Tables
  useEffect(() => {
    const unsub = subscribeRealtimeEvent((event) => {
      if (
        event.type === 'ORDER_CREATED' ||
        event.type === 'ORDER_UPDATED' ||
        event.type === 'SESSION_CLOSED' ||
        event.type === 'ORDER_PAID' ||
        event.type === 'TABLE_BLANKED'
      ) {
        queryClient.invalidateQueries({ queryKey: ['live-tables'] });
        queryClient.invalidateQueries({ queryKey: ['staff-orders'] });
      }
    });

    return () => unsub();
  }, [queryClient]);

  // ── Keep selected table in sync with live data ──
  useEffect(() => {
    if (!selectedTable) return;
    const updated = tables.find((t) => t.id === selectedTable.id);
    if (updated) setSelectedTable(updated);
  }, [tables]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Filter logic ──
  const filtered = useMemo(() => {
    switch (filter) {
      case 'occupied':
        return tables.filter((t) => t.isOccupied);
      case 'free':
        return tables.filter((t) => !t.isOccupied);
      case 'ready':
        return tables.filter((t) => t.orders.some((o) => o.status === 'READY'));
      default:
        return tables;
    }
  }, [tables, filter]);

  // ── Counts for chips ──
  const counts = useMemo(
    () => ({
      all: tables.length,
      occupied: tables.filter((t) => t.isOccupied).length,
      free: tables.filter((t) => !t.isOccupied).length,
      ready: tables.filter((t) => t.orders.some((o) => o.status === 'READY')).length,
    }),
    [tables]
  );

  // ── Actions ──
  const handleMarkServed = useCallback(
    async (orderId: string) => {
      if (!token) return;
      setUpdatingOrderId(orderId);
      try {
        await updateStaffOrderStatus(token, orderId, 'SERVED');
        await queryClient.invalidateQueries({ queryKey: ['live-tables'] });
        toast.success('Order marked as served');
      } catch {
        toast.error('Failed to update order');
      } finally {
        setUpdatingOrderId(null);
      }
    },
    [token, queryClient]
  );

  const handleCancelOrder = useCallback(
    async (orderId: string) => {
      if (!token) return;
      setCancelOrderId(null);
      setUpdatingOrderId(orderId);
      try {
        await updateStaffOrderStatus(token, orderId, 'REJECTED', 'Cancelled by staff');
        await queryClient.invalidateQueries({ queryKey: ['live-tables'] });
        toast.success('Order cancelled');
      } catch {
        toast.error('Failed to cancel order');
      } finally {
        setUpdatingOrderId(null);
      }
    },
    [token, queryClient]
  );

  const handleCloseTable = useCallback(async () => {
    if (!token || !selectedTable) return;
    const sessId = selectedTable.session?.id || `sess_${selectedTable.id}`;
    setClosingSessionId(sessId);
    try {
      await closeTableSession(token, sessId, selectedTable.id);
      setShowCloseConfirm(false);
      const tblNum = selectedTable.tableNumber;
      setSelectedTable(null);
      await queryClient.invalidateQueries({ queryKey: ['live-tables'] });
      await queryClient.invalidateQueries({ queryKey: ['staff-orders'] });
      await queryClient.invalidateQueries({ queryKey: ['staff-orders-history'] });
      toast.success(`Payment settled. ${tblNum} is now cleared and free!`);
    } catch {
      toast.error('Failed to close table');
    } finally {
      setClosingSessionId(null);
    }
  }, [token, selectedTable, queryClient]);

  // ── Chip button ──
  function FilterChipButton({
    value,
    label,
    count,
    icon: Icon,
    className: cls,
  }: {
    value: FilterChip;
    label: string;
    count: number;
    icon?: React.ElementType;
    className?: string;
  }) {
    return (
      <button
        onClick={() => setFilter(value)}
        className={cn(
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-150 min-h-[36px]',
          filter === value
            ? 'bg-primary text-primary-foreground shadow-soft-sm'
            : 'bg-muted text-muted-foreground hover:bg-muted/80',
          cls
        )}
      >
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {label}
        <span
          className={cn(
            'ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold',
            filter === value ? 'bg-white/20 text-white' : 'bg-background text-foreground'
          )}
        >
          {count}
        </span>
      </button>
    );
  }

  // ── Derived: session total & occupancy ──
  const sessionTotal = selectedTable
    ? selectedTable.orders.reduce((sum, o) => sum + o.total, 0)
    : 0;

  const occupancyRate = counts.all > 0 ? Math.round((counts.occupied / counts.all) * 100) : 0;

  const isSelectedTableAllServed =
    selectedTable?.isOccupied &&
    selectedTable.orders.length > 0 &&
    selectedTable.orders.every((o) => o.status === 'SERVED');

  return (
    <div className="flex flex-col h-full gap-5 p-4 sm:p-6">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">Floor View</h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Sync
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {counts.occupied} occupied · {counts.free} free · {occupancyRate}% floor capacity
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Connection indicator */}
          {!isSocketConnected && (
            <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5 rounded-full border border-amber-200 dark:border-amber-800">
              <WifiOff className="w-3.5 h-3.5" />
              Reconnecting…
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="gap-1.5 h-9"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* ── Live Occupancy & Status Metrics Bar ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Metric 1: Occupancy Rate */}
        <div className="rounded-2xl border border-border bg-card p-4 flex flex-col justify-between shadow-soft-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider">Occupancy Rate</span>
            <Users className="w-4 h-4 text-primary" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-foreground">{occupancyRate}%</span>
            <span className="text-xs text-muted-foreground font-medium">({counts.occupied}/{counts.all} tables)</span>
          </div>
          <div className="w-full bg-muted rounded-full h-1.5 mt-2.5 overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                occupancyRate >= 80 ? 'bg-amber-500' : occupancyRate >= 50 ? 'bg-primary' : 'bg-emerald-500'
              )}
              style={{ width: `${occupancyRate}%` }}
            />
          </div>
        </div>

        {/* Metric 2: Ready to Serve */}
        <div
          className={cn(
            'rounded-2xl border p-4 flex flex-col justify-between shadow-soft-xs transition-colors',
            counts.ready > 0
              ? 'border-green-500/40 bg-green-500/5 dark:bg-green-950/20'
              : 'border-border bg-card'
          )}
        >
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider">Ready to Serve</span>
            <CheckCircle2
              className={cn(
                'w-4 h-4',
                counts.ready > 0 ? 'text-green-500 animate-pulse' : 'text-muted-foreground'
              )}
            />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-foreground">{counts.ready}</span>
            <span className="text-xs text-muted-foreground font-medium">
              {counts.ready === 1 ? 'table' : 'tables'} ready
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-2">
            {counts.ready > 0 ? 'Plated dishes waiting for runner' : 'No orders awaiting pickup'}
          </p>
        </div>

        {/* Metric 3: Active / Dining */}
        <div className="rounded-2xl border border-border bg-card p-4 flex flex-col justify-between shadow-soft-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Tables</span>
            <Utensils className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-foreground">{counts.occupied}</span>
            <span className="text-xs text-muted-foreground font-medium">currently seated</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-2">
            {counts.occupied > 0 ? 'Dining now · Clears on payment' : 'All tables currently free'}
          </p>
        </div>

        {/* Metric 4: Free / Available */}
        <div className="rounded-2xl border border-border bg-card p-4 flex flex-col justify-between shadow-soft-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider">Available Free</span>
            <CircleDot className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-foreground">{counts.free}</span>
            <span className="text-xs text-muted-foreground font-medium">ready to seat</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-2">
            {counts.free > 0 ? 'Clean & ready for new guests' : 'Full capacity · No free tables'}
          </p>
        </div>
      </div>

      {/* Filter chips */}
      <div className="flex items-center gap-2 flex-wrap">
        <FilterChipButton value="all" label="All" count={counts.all} icon={LayoutGrid} />
        <FilterChipButton value="occupied" label="Occupied" count={counts.occupied} icon={Users} />
        <FilterChipButton value="free" label="Free" count={counts.free} icon={CircleDot} />
        <FilterChipButton
          value="ready"
          label="Has Ready"
          count={counts.ready}
          icon={CheckCircle2}
          className={counts.ready > 0 && filter !== 'ready' ? 'ring-1 ring-green-400' : undefined}
        />
      </div>

      {/* Main content */}
      {isLoading ? (
        <TableGridSkeleton />
      ) : isError ? (
        <ErrorState
          title="Couldn't load tables"
          message="Check your network connection and try refreshing the floor view."
          onRetry={() => refetch()}
          retryLabel="Retry"
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Utensils}
          title={
            filter === 'ready'
              ? 'No tables with ready orders'
              : filter === 'occupied'
              ? 'No occupied tables right now'
              : 'No tables found'
          }
          description={
            filter === 'free'
              ? 'All tables are currently occupied.'
              : 'Use the filter chips above to switch views.'
          }
          action={
            filter !== 'all'
              ? { label: 'Show all', onClick: () => setFilter('all') }
              : undefined
          }
        />
      ) : (
        <motion.div
          layout
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4"
        >
          <AnimatePresence mode="popLayout">
            {filtered.map((table) => (
              <TableCard
                key={table.id}
                table={table}
                onClick={() => setSelectedTable(table)}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {/* ── Table Detail Sheet ── */}
      <Sheet open={!!selectedTable} onOpenChange={(open) => !open && setSelectedTable(null)}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-md flex flex-col gap-0 p-0 overflow-hidden"
        >
          {selectedTable && (
            <>
              {/* Sheet header */}
              <SheetHeader className="px-5 pt-5 pb-4 border-b border-border">
                <div className="flex items-center justify-between">
                  <SheetTitle className="text-lg font-bold">
                    {selectedTable.tableNumber}
                  </SheetTitle>
                  {selectedTable.isOccupied ? (
                    isSelectedTableAllServed ? (
                      <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-semibold">
                        Served · Dining
                      </Badge>
                    ) : (
                      <Badge className="bg-primary/10 text-primary border-0 text-xs">
                        Occupied
                      </Badge>
                    )
                  ) : (
                    <Badge variant="outline" className="text-xs border-dashed text-muted-foreground">
                      Free
                    </Badge>
                  )}
                </div>

                {selectedTable.session && (
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Opened {elapsedText(selectedTable.session.openedAt)} ago
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      Cap. {selectedTable.capacity}
                    </span>
                  </div>
                )}

                {selectedTable.orders?.some((o) => o.customerName || o.customerPhone) && (
                  <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground mt-2 bg-muted/60 px-2.5 py-1.5 rounded-xl border border-border/60">
                    <User className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="text-foreground">
                      {selectedTable.orders.find((o) => o.customerName)?.customerName || 'Guest'}
                    </span>
                    {selectedTable.orders.find((o) => o.customerPhone)?.customerPhone && (
                      <>
                        <span>•</span>
                        <Phone className="w-3 h-3 text-muted-foreground shrink-0" />
                        <span className="font-mono text-muted-foreground">
                          {selectedTable.orders.find((o) => o.customerPhone)?.customerPhone}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </SheetHeader>

              {/* Orders list */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                {/* Notice if all orders are served */}
                {isSelectedTableAllServed && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5 shadow-sm">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">All orders served to table</p>
                      <p className="text-emerald-700 dark:text-emerald-300 mt-0.5">
                        Table stays occupied while guests dine. Once payment is received, click <strong>Payment Done · Clear Table</strong> below to make this table Free.
                      </p>
                    </div>
                  </div>
                )}

                {selectedTable.orders.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground text-sm">
                    No orders yet.
                  </div>
                ) : (
                  <>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                      Orders ({selectedTable.orders.length})
                    </p>
                    {selectedTable.orders.map((order) => (
                      <OrderRow
                        key={order.id}
                        order={order}
                        canManage={canManage}
                        onMarkServed={handleMarkServed}
                        onCancel={(id) => setCancelOrderId(id)}
                        isUpdating={updatingOrderId === order.id}
                      />
                    ))}
                  </>
                )}
              </div>

              {/* Footer: total + clear / close table */}
              {selectedTable.isOccupied && (
                <div className="border-t border-border px-5 py-4 space-y-3 bg-background">
                  {/* Session total */}
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground font-medium">Session total</span>
                    <span className="text-base font-bold text-foreground">
                      <Money paise={sessionTotal} />
                    </span>
                  </div>

                  {/* Payment Done & Clear Table — prominent action */}
                  {canManage && (
                    <Button
                      size="lg"
                      className="w-full gap-2 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-bold shadow-lg shadow-green-600/20 active:scale-[0.99] transition"
                      onClick={() => setShowCloseConfirm(true)}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Payment Done · Clear Table
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* ── Cancel Order confirmation ── */}
      <Dialog open={!!cancelOrderId} onOpenChange={(open) => !open && setCancelOrderId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Cancel order?</DialogTitle>
            <DialogDescription>
              This will cancel the order and notify the kitchen. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setCancelOrderId(null)}>
              Keep Order
            </Button>
            <Button
              variant="destructive"
              disabled={!!updatingOrderId}
              onClick={() => cancelOrderId && handleCancelOrder(cancelOrderId)}
            >
              Cancel Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Payment Done / Clear Table confirmation ── */}
      <Dialog open={showCloseConfirm} onOpenChange={setShowCloseConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Payment Done & Clear {selectedTable?.tableNumber}?</DialogTitle>
            <DialogDescription>
              Confirm that payment has been received and customer is finished. This will close the session and immediately clear {selectedTable?.tableNumber} back to Free.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowCloseConfirm(false)}>
              Go Back
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              disabled={!!closingSessionId}
              onClick={handleCloseTable}
            >
              {closingSessionId ? 'Clearing…' : 'Confirm Payment & Clear Table'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
