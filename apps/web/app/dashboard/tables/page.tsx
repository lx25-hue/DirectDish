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
  const isOccupied = table.isOccupied && table.session;
  const oldestOrder = table.orders.length
    ? table.orders.reduce((a, b) =>
        new Date(a.id) < new Date(b.id) ? a : b
      )
    : null;

  // Oldest waiting time — use session.openedAt as proxy since LiveTableOrder has no createdAt
  const waitText =
    isOccupied && table.session ? elapsedText(table.session.lastOrderAt) : null;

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
        'relative w-full text-left rounded-2xl border p-4 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 min-h-[140px] flex flex-col',
        isOccupied
          ? 'bg-card border-border shadow-soft-sm hover:shadow-soft-md'
          : 'bg-muted/50 border-dashed border-border/60 hover:bg-muted/80',
        hasReady && 'ring-2 ring-green-400 dark:ring-green-500'
      )}
    >
      {/* READY pulse ring */}
      {hasReady && (
        <span className="absolute inset-0 rounded-2xl ring-2 ring-green-400 dark:ring-green-500 animate-pulse pointer-events-none" />
      )}

      {/* Header row */}
      <div className="flex items-start justify-between mb-2">
        <span className="font-bold text-sm sm:text-base text-foreground leading-tight">
          {table.tableNumber}
        </span>
        {isOccupied ? (
          <Badge
            variant="secondary"
            className="text-[10px] px-1.5 py-0.5 h-auto bg-primary/10 text-primary border-0"
          >
            {table.orders.length} order{table.orders.length !== 1 ? 's' : ''}
          </Badge>
        ) : (
          <Badge
            variant="outline"
            className="text-[10px] px-1.5 py-0.5 h-auto text-muted-foreground border-dashed"
          >
            Free
          </Badge>
        )}
      </div>

      {isOccupied && table.session ? (
        <>
          {/* Capacity */}
          <div className="flex items-center gap-1 text-[11px] text-muted-foreground mb-2">
            <Users className="w-3 h-3" />
            <span>Cap. {table.capacity}</span>
            {waitText && (
              <>
                <span className="mx-0.5">·</span>
                <Clock className="w-3 h-3" />
                <span>{waitText}</span>
              </>
            )}
          </div>

          {/* Order status dots */}
          <div className="flex flex-wrap gap-1.5 mb-2">
            {table.orders.map((o) => (
              <div key={o.id} className="flex items-center gap-1">
                <StatusDot status={o.status} />
                <span className={cn('text-[10px] font-medium', getConfig(o.status).text)}>
                  #{o.orderNo}
                </span>
              </div>
            ))}
          </div>

          {/* Total */}
          <div className="mt-auto pt-1 border-t border-border/50">
            <p className="text-xs text-muted-foreground">Est. total</p>
            <p className="text-sm font-bold text-foreground">
              <Money paise={table.estimatedTotal} />
            </p>
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground/50 mt-2">
          <Utensils className="w-6 h-6 mb-1" />
          <span className="text-xs">Empty</span>
        </div>
      )}

      {/* Tap hint */}
      {isOccupied && (
        <ChevronRight className="absolute bottom-3 right-3 w-4 h-4 text-muted-foreground/40" />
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
    refetchInterval: isSocketConnected ? false : 5000,
    staleTime: 10_000,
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
    if (!token || !selectedTable?.session) return;
    setClosingSessionId(selectedTable.session.id);
    try {
      await closeTableSession(token, selectedTable.session.id);
      setShowCloseConfirm(false);
      setSelectedTable(null);
      await queryClient.invalidateQueries({ queryKey: ['live-tables'] });
      toast.success(`${selectedTable.tableNumber} closed`);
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

  // ── Derived: session total ──
  const sessionTotal = selectedTable
    ? selectedTable.orders.reduce((sum, o) => sum + o.total, 0)
    : 0;

  return (
    <div className="flex flex-col h-full gap-4 p-4 sm:p-6">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Floor View</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {counts.occupied} occupied · {counts.free} free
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
                    <Badge className="bg-primary/10 text-primary border-0 text-xs">
                      Occupied
                    </Badge>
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
              </SheetHeader>

              {/* Orders list */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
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

              {/* Footer: total + close table */}
              {selectedTable.isOccupied && selectedTable.session && (
                <div className="border-t border-border px-5 py-4 space-y-3 bg-background">
                  {/* Session total */}
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground font-medium">Session total</span>
                    <span className="text-base font-bold text-foreground">
                      <Money paise={sessionTotal} />
                    </span>
                  </div>

                  {/* Close table — owners & managers only */}
                  {canManage && (
                    <Button
                      variant="outline"
                      className="w-full gap-2 text-destructive border-destructive/30 hover:bg-destructive/10"
                      onClick={() => setShowCloseConfirm(true)}
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Close Table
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

      {/* ── Close Table confirmation ── */}
      <Dialog open={showCloseConfirm} onOpenChange={setShowCloseConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Close {selectedTable?.tableNumber}?</DialogTitle>
            <DialogDescription>
              Customer left / table cleared. This will close the session and free the table.
              All pending orders should be resolved first.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowCloseConfirm(false)}>
              Go Back
            </Button>
            <Button
              variant="destructive"
              disabled={!!closingSessionId}
              onClick={handleCloseTable}
            >
              {closingSessionId ? 'Closing…' : 'Close Table'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
