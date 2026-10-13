'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  History,
  Clock,
  Printer,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Search,
  RefreshCw,
  Filter,
  Sparkles,
  Calendar,
  DollarSign,
  TrendingUp,
  User,
  Phone,
  FileText,
  UtensilsCrossed,
  ArrowUpDown,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { StaffOrder, fetchStaffOrders, fetchStaffOrdersSince, markStaffOrderPaid } from '@/lib/staff-api';
import { subscribeRealtimeEvent } from '@/lib/realtime-channel';
import { KitchenTicketPrint, triggerOrderPrint } from '@/components/KitchenTicketPrint';
import { Money } from '@/components/ui-kit/Money';
import { EmptyState } from '@/components/ui-kit/EmptyState';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

export default function OrderHistoryDisplayPage() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SERVED' | 'DECLINED'>('ALL');
  const [timeFilter, setTimeFilter] = useState<'today' | 'yesterday' | '7d' | '30d'>('today');
  const [printingOrder, setPrintingOrder] = useState<StaffOrder | null>(null);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);

  const handleMarkPaid = async (order: StaffOrder) => {
    if (!token) return;
    setPayingOrderId(order.id);
    try {
      await markStaffOrderPaid(token, order.id, order.tableId || order.table?.id, true);
      toast.success(
        `Order #${order.orderNo} marked as Paid. ${
          order.table?.tableNumber || 'Table'
        } is now clear & blank!`
      );
      await refetch();
      await queryClient.invalidateQueries({ queryKey: ['live-tables'] });
      await queryClient.invalidateQueries({ queryKey: ['staff-orders'] });
    } catch {
      toast.error('Failed to update payment status');
    } finally {
      setPayingOrderId(null);
    }
  };

  // Live digital clock
  useEffect(() => {
    const updateTime = () => {
      setCurrentTime(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch orders from API
  const {
    data: allOrders = [],
    isLoading,
    isRefetching,
    refetch,
  } = useQuery<StaffOrder[]>({
    queryKey: ['staff-orders-history', timeFilter],
    queryFn: async () => {
      if (!token) return [];
      return await fetchStaffOrders(token, { date: timeFilter });
    },
    enabled: !!token,
    staleTime: 4000,
    refetchInterval: 5000,
  });

  // Real-time synchronization: when orders update or serve, refresh history live
  useEffect(() => {
    const unsub = subscribeRealtimeEvent((event) => {
      if (
        event.type === 'ORDER_UPDATED' ||
        event.type === 'ORDER_CREATED' ||
        event.type === 'ORDER_PAID' ||
        event.type === 'SESSION_CLOSED' ||
        event.type === 'TABLE_BLANKED'
      ) {
        refetch();
      }
    });
    return () => unsub();
  }, [refetch]);

  // Filter for history: orders that are completed/served or rejected/cancelled, or all recent orders
  const historyOrders = useMemo(() => {
    return allOrders.filter((order) => {
      // 1. Status Filter
      if (statusFilter === 'SERVED' && order.status !== 'SERVED') return false;
      if (
        statusFilter === 'DECLINED' &&
        order.status !== 'REJECTED' &&
        order.status !== 'CANCELLED'
      )
        return false;

      // 2. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const codeMatch = String(order.orderNo).toLowerCase().includes(q);
        const tableMatch = (order.table?.tableNumber || '').toLowerCase().includes(q);
        const nameMatch = (order.customerName || '').toLowerCase().includes(q);
        const phoneMatch = (order.customerPhone || '').toLowerCase().includes(q);
        const itemMatch = (order.items || []).some((it) => (it.name || '').toLowerCase().includes(q));

        if (!codeMatch && !tableMatch && !nameMatch && !phoneMatch && !itemMatch) {
          return false;
        }
      }

      return true;
    });
  }, [allOrders, statusFilter, searchQuery]);

  // Metrics Summary
  const stats = useMemo(() => {
    const servedOrders = allOrders.filter((o) => o.status === 'SERVED');
    const totalRevenue = servedOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const totalDishes = servedOrders.reduce(
      (sum, o) => sum + (o.items || []).reduce((s, it) => s + (it.quantity || 1), 0),
      0
    );
    const avgTicket = servedOrders.length > 0 ? Math.round(totalRevenue / servedOrders.length) : 0;

    return {
      totalServed: servedOrders.length,
      totalRevenue,
      totalDishes,
      avgTicket,
    };
  }, [allOrders]);

  return (
    <div className="space-y-6">
      {/* ── Hidden Print Receipt ── */}
      {printingOrder && (
        <KitchenTicketPrint
          order={printingOrder}
          restaurantName={user?.restaurantName || 'DIRECTDISH'}
          onPrinted={() => setPrintingOrder(null)}
        />
      )}

      {/* ── Top Header Display ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-3xl bg-card border border-border shadow-soft-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shadow-soft-xs">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-2">
                Order History Display
                <Badge variant="outline" className="text-[10px] font-bold py-0.5 px-2 bg-primary/5 text-primary border-primary/20">
                  Display Mode
                </Badge>
              </h1>
              <p className="text-xs text-muted-foreground font-medium">
                Live chronological record of recent and completed dining sessions
              </p>
            </div>
          </div>
        </div>

        {/* Right Info: Live Clock & Refresh */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {currentTime && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-muted/60 border border-border text-xs font-mono font-bold text-foreground">
              <Clock className="w-3.5 h-3.5 text-primary" />
              <span>{currentTime}</span>
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="rounded-xl text-xs font-bold gap-1.5 border-border"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin text-primary' : ''}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* ── Key Metrics Overview Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-card border border-border shadow-soft-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Completed Orders
            </div>
            <div className="text-xl sm:text-2xl font-black text-foreground">
              {stats.totalServed}
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-border shadow-soft-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Total Revenue
            </div>
            <div className="text-xl sm:text-2xl font-black text-foreground">
              <Money paise={stats.totalRevenue} />
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-border shadow-soft-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <UtensilsCrossed className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Plates Served
            </div>
            <div className="text-xl sm:text-2xl font-black text-foreground">
              {stats.totalDishes}
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-border shadow-soft-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Avg Ticket Size
            </div>
            <div className="text-xl sm:text-2xl font-black text-foreground">
              <Money paise={stats.avgTicket} />
            </div>
          </div>
        </div>
      </div>

      {/* ── Filters & Search Control Bar ── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-card border border-border">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Order Code, Table, customer or dish..."
            className="pl-9 h-10 rounded-xl bg-muted/40 border-border text-xs font-medium"
          />
        </div>

        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <Button
            variant={statusFilter === 'ALL' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setStatusFilter('ALL')}
            className="rounded-xl text-xs font-bold h-9 px-3"
          >
            All ({allOrders.length})
          </Button>
          <Button
            variant={statusFilter === 'SERVED' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setStatusFilter('SERVED')}
            className="rounded-xl text-xs font-bold h-9 px-3 text-emerald-600 dark:text-emerald-400"
          >
            Served ({allOrders.filter((o) => o.status === 'SERVED').length})
          </Button>
          <Button
            variant={statusFilter === 'DECLINED' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setStatusFilter('DECLINED')}
            className="rounded-xl text-xs font-bold h-9 px-3 text-destructive"
          >
            Declined ({allOrders.filter((o) => o.status === 'REJECTED' || o.status === 'CANCELLED').length})
          </Button>

          {/* Time Filter */}
          <div className="h-4 w-[1px] bg-border mx-1" />
          <select
            value={timeFilter}
            onChange={(e) => setTimeFilter(e.target.value as any)}
            className="h-9 px-2.5 rounded-xl bg-muted/50 border border-border text-xs font-bold text-foreground cursor-pointer"
          >
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="7d">Past 7 Days</option>
            <option value="30d">Past 30 Days</option>
          </select>
        </div>
      </div>

      {/* ── History Order List ── */}
      {isLoading ? (
        <div className="p-12 text-center text-muted-foreground text-xs font-bold animate-pulse">
          Loading order history...
        </div>
      ) : historyOrders.length === 0 ? (
        <EmptyState
          title="No History Found"
          description={
            searchQuery
              ? `No historical orders match "${searchQuery}". Try modifying your filter.`
              : 'Recent completed orders will automatically appear here in the History display.'
          }
          icon={History}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <AnimatePresence mode="popLayout">
            {historyOrders.map((order) => {
              const isServed = order.status === 'SERVED';
              const isDeclined = order.status === 'REJECTED' || order.status === 'CANCELLED';

              const statusBadgeConfig = isServed
                ? {
                    label: 'SERVED',
                    class: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
                    icon: CheckCircle2,
                  }
                : isDeclined
                ? {
                    label: order.status,
                    class: 'bg-destructive/10 text-destructive border-destructive/20',
                    icon: XCircle,
                  }
                : {
                    label: order.status,
                    class: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
                    icon: Clock,
                  };

              const StatusIcon = statusBadgeConfig.icon;

              return (
                <motion.div
                  key={order.id}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  className="rounded-3xl p-5 bg-card border border-border shadow-soft-sm flex flex-col justify-between space-y-4 hover:border-primary/40 transition-all"
                >
                  {/* Top Bar: Table, Order Code & Status */}
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-black text-foreground tracking-tight">
                            {order.table?.tableNumber?.toLowerCase().startsWith('table')
                              ? order.table.tableNumber
                              : `Table ${order.table?.tableNumber || '?'}`}
                          </span>
                          <span className="text-xs font-mono font-bold bg-muted text-foreground px-2.5 py-0.5 rounded-lg border border-border">
                            Order Code: {order.orderNo}
                          </span>
                        </div>

                        {/* Customer Info */}
                        {(order.customerName || order.customerPhone) && (
                          <div className="flex items-center gap-1.5 mt-1.5 text-xs text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-lg border border-border/70 max-w-fit">
                            <User className="w-3.5 h-3.5 text-primary shrink-0" />
                            <span className="font-bold text-foreground">
                              {order.customerName || 'Diner'}
                            </span>
                            {order.customerPhone && (
                              <span className="font-mono text-muted-foreground">
                                • {order.customerPhone}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Status Badges: Order Status + Payment Status */}
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-1 px-2.5 py-1 rounded-lg border ${statusBadgeConfig.class}`}
                        >
                          <StatusIcon className="w-3 h-3 stroke-[2.5]" />
                          <span>{statusBadgeConfig.label}</span>
                        </Badge>

                        {order.isPaid ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1 px-2 py-0.5 rounded-lg border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                          >
                            <CheckCircle2 className="w-3 h-3 stroke-[2.5]" />
                            <span>PAID</span>
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1 px-2 py-0.5 rounded-lg border bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                          >
                            <Clock className="w-3 h-3" />
                            <span>UNPAID</span>
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Timestamp */}
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-medium pt-1 border-t border-border/60">
                      <Clock className="w-3.5 h-3.5 text-muted-foreground/80 shrink-0" />
                      <span>
                        {new Date(order.createdAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                        })}{' '}
                        at{' '}
                        {new Date(order.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    {/* Rejection / Note Callout */}
                    {(order.rejectReason || order.customerNote) && (
                      <div className="p-2.5 rounded-xl bg-muted/50 border border-border text-xs leading-relaxed">
                        {order.rejectReason && (
                          <div className="text-destructive font-bold flex items-center gap-1.5 mb-0.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            Reason: {order.rejectReason}
                          </div>
                        )}
                        {order.customerNote && !order.rejectReason && (
                          <div className="text-muted-foreground italic">
                            &ldquo;{order.customerNote}&rdquo;
                          </div>
                        )}
                      </div>
                    )}

                    {/* Itemized Dishes List */}
                    <div className="space-y-1.5 pt-2">
                      <div className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/70">
                        Dishes Ordered
                      </div>
                      <div className="divide-y divide-border/50 max-h-48 overflow-y-auto pr-1">
                        {(order.items || []).map((item, idx) => (
                          <div
                            key={item.id || idx}
                            className="flex items-center justify-between py-1.5 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0 pr-2">
                              <span className="w-5 h-5 rounded-md bg-muted text-foreground flex items-center justify-center text-[11px] font-black shrink-0 border border-border">
                                {item.quantity}×
                              </span>
                              <span className="font-semibold text-foreground truncate">
                                {item.name}
                              </span>
                            </div>
                            <span className="font-mono text-muted-foreground font-bold shrink-0">
                              <Money paise={item.price * item.quantity} />
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Bottom: Totals & Receipt Action */}
                  <div className="pt-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-bold text-muted-foreground uppercase">
                        Bill Total
                      </div>
                      <div className="text-lg font-black text-foreground">
                        <Money paise={order.total} />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!order.isPaid && order.status !== 'CANCELLED' && order.status !== 'REJECTED' && (
                        <Button
                          size="sm"
                          disabled={payingOrderId === order.id}
                          onClick={() => handleMarkPaid(order)}
                          className="rounded-xl text-xs font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white shadow-soft-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{payingOrderId === order.id ? 'Clearing…' : 'Mark Paid & Free Table'}</span>
                        </Button>
                      )}

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPrintingOrder(order)}
                        className="rounded-xl text-xs font-bold gap-1.5 border-border hover:bg-muted"
                      >
                        <Printer className="w-3.5 h-3.5 text-muted-foreground" />
                        <span>Print</span>
                      </Button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
