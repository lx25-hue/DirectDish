'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UtensilsCrossed,
  Clock,
  Printer,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  Check,
  Search,
  RefreshCw,
  Bell,
  Volume2,
  VolumeX,
  WifiOff,
  Filter,
  Sparkles,
  ChevronRight,
  Flame,
  ChefHat,
  ConciergeBell,
  User,
  Phone,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import {
  StaffOrder,
  fetchStaffOrders,
  fetchStaffOrdersSince,
  updateStaffOrderStatus,
} from '@/lib/staff-api';
import { getStaffSocket, disconnectStaffSocket } from '@/lib/staff-socket';
import { subscribeRealtimeEvent } from '@/lib/realtime-channel';
import { soundManager, isSoundEnabled, setSoundEnabled } from '@/lib/sound';
import { KitchenTicketPrint, triggerOrderPrint } from '@/components/KitchenTicketPrint';
import { Money } from '@/components/ui-kit/Money';
import { EmptyState } from '@/components/ui-kit/EmptyState';
import { ErrorState } from '@/components/ui-kit/ErrorState';
import { OrderBoardSkeleton } from '@/components/ui-kit/LoadingSkeletons';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

// Helper to compute elapsed time and urgency level
function getElapsedInfo(dateStr: string, status: string): { text: string; urgency: 'normal' | 'amber' | 'red' } {
  const diffMs = Math.max(0, Date.now() - new Date(dateStr).getTime());
  const diffMins = Math.floor(diffMs / 60000);

  let text = 'Just now';
  if (diffMins < 1) {
    text = '< 1m ago';
  } else if (diffMins < 60) {
    text = `${diffMins}m ago`;
  } else {
    const hrs = Math.floor(diffMins / 60);
    text = `${hrs}h ${diffMins % 60}m ago`;
  }

  let urgency: 'normal' | 'amber' | 'red' = 'normal';
  if (status === 'NEW') {
    if (diffMins >= 10) urgency = 'red';
    else if (diffMins >= 5) urgency = 'amber';
  }

  return { text, urgency };
}

export default function DashboardOrdersPage() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();

  // Filters
  const [timeFilter, setTimeFilter] = useState<'today' | 'last3h'>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileTab, setMobileTab] = useState<'NEW' | 'KITCHEN' | 'READY'>('NEW');

  // Realtime & Connection states
  const [isSocketConnected, setIsSocketConnected] = useState(true);
  const [wasDisconnected, setWasDisconnected] = useState(false);
  const cursorRef = useRef<string | null>(null);

  // Audio & Autoplay state
  const [soundUnlocked, setSoundUnlocked] = useState(true);
  const [soundMuted, setSoundMuted] = useState(false);

  // Printing state
  const [isAutoPrintEnabled, setIsAutoPrintEnabled] = useState(false);
  const [printingOrder, setPrintingOrder] = useState<StaffOrder | null>(null);

  // Rejection dialog state
  const [rejectingOrder, setRejectingOrder] = useState<StaffOrder | null>(null);
  const [rejectReasonChip, setRejectReasonChip] = useState<string>('');
  const [rejectCustomText, setRejectCustomText] = useState<string>('');
  const [isRejecting, setIsRejecting] = useState(false);

  // Ticker for updating elapsed time every 30 seconds
  const [, setTicker] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setTicker((prev) => prev + 1);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // Sync sound muted state with local storage
  useEffect(() => {
    setSoundMuted(!isSoundEnabled());
  }, []);

  // 1. TanStack Query for orders
  const {
    data: allOrders = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<StaffOrder[]>({
    queryKey: ['staff-orders', timeFilter],
    queryFn: async () => {
      if (!token) return [];
      const data = await fetchStaffOrders(token, { date: timeFilter });
      if (data.length > 0) {
        cursorRef.current = `${data[0].updatedAt}_${data[0].id}`;
      }
      return data;
    },
    enabled: !!token,
    staleTime: 2000,
    refetchInterval: 5000,
  });

  // 2. Realtime Socket.IO Connection & Catch-up
  useEffect(() => {
    if (!token) return;

    const socket = getStaffSocket(token);

    socket.on('connect', async () => {
      setIsSocketConnected(true);
      if (wasDisconnected) {
        toast.success('Live connection restored!');
        setWasDisconnected(false);
        // Catch-up request through /orders/since
        try {
          const catchUp = await fetchStaffOrdersSince(token, cursorRef.current);
          if (catchUp.orders && catchUp.orders.length > 0) {
            queryClient.setQueryData<StaffOrder[]>(['staff-orders', timeFilter], (prev = []) => {
              const map = new Map<string, StaffOrder>();
              for (const ord of catchUp.orders) map.set(ord.id, ord);
              for (const ord of prev) {
                if (!map.has(ord.id)) map.set(ord.id, ord);
              }
              return Array.from(map.values());
            });
            if (catchUp.nextCursor) {
              cursorRef.current = catchUp.nextCursor;
            }
          }
        } catch (e) {
          console.error('Failed to catch up orders on reconnect:', e);
        }
      }
    });

    socket.on('disconnect', () => {
      setIsSocketConnected(false);
      setWasDisconnected(true);
    });

    // Incoming new order
    socket.on('order.created', (newOrder: StaffOrder) => {
      queryClient.setQueryData<StaffOrder[]>(['staff-orders', timeFilter], (prev = []) => {
        if (prev.some((o) => o.id === newOrder.id)) return prev;
        return [newOrder, ...prev];
      });

      // Auto print if enabled
      if (isAutoPrintEnabled) {
        triggerOrderPrint(newOrder, setPrintingOrder);
      }
    });

    // Status updated order
    socket.on('order.updated', (updatedOrder: StaffOrder) => {
      queryClient.setQueryData<StaffOrder[]>(['staff-orders', timeFilter], (prev = []) => {
        const index = prev.findIndex((o) => o.id === updatedOrder.id);
        if (index >= 0) {
          const next = [...prev];
          next[index] = {
            ...next[index],
            ...updatedOrder,
            status: updatedOrder.status || next[index].status,
            items: updatedOrder.items && updatedOrder.items.length > 0 ? updatedOrder.items : next[index].items || [],
            table: updatedOrder.table?.tableNumber ? updatedOrder.table : next[index].table || { id: next[index].tableId, tableNumber: 'Table' },
          };
          return next;
        }
        return prev;
      });
    });

    return () => {
      disconnectStaffSocket();
    };
  }, [token, timeFilter, wasDisconnected, isAutoPrintEnabled, queryClient]);

  // Universal cross-tab/device realtime event synchronization
  useEffect(() => {
    const unsub = subscribeRealtimeEvent((event) => {
      if (event.type === 'ORDER_CREATED' && event.order) {
        queryClient.setQueryData<StaffOrder[]>(['staff-orders', timeFilter], (prev = []) => {
          if (prev.some((o) => o.id === event.order.id)) return prev;
          return [event.order, ...prev];
        });
        if (!soundMuted) {
          soundManager.playOrderChime();
        }
        toast.info(`🔔 New Order Code: ${event.order.orderNo || ''} from ${event.order.table?.tableNumber || 'Table'}`);
        if (isAutoPrintEnabled) {
          triggerOrderPrint(event.order, setPrintingOrder);
        }
      } else if (event.type === 'ORDER_UPDATED' && (event.orderId || event.order?.id)) {
        const targetId = event.orderId || event.order?.id;
        queryClient.setQueryData<StaffOrder[]>(['staff-orders', timeFilter], (prev = []) => {
          const idx = prev.findIndex((o) => o.id === targetId || (event.order && o.orderNo === event.order.orderNo));
          if (idx >= 0) {
            const next = [...prev];
            const incoming = event.order || {};
            next[idx] = {
              ...next[idx],
              ...incoming,
              status: (event.status || incoming.status || next[idx].status) as any,
              rejectReason: event.reason !== undefined ? event.reason : incoming.rejectReason || next[idx].rejectReason,
              items: incoming.items && incoming.items.length > 0 ? incoming.items : next[idx].items || [],
              table: incoming.table?.tableNumber ? incoming.table : next[idx].table || { id: next[idx].tableId, tableNumber: 'Table' },
            };
            return next;
          }
          return prev;
        });
      }
    });

    return () => unsub();
  }, [timeFilter, soundMuted, isAutoPrintEnabled, queryClient]);

  // 3. Audio repeating alerts & Browser Tab Title sync
  const newOrdersCount = useMemo(() => {
    return allOrders.filter((o) => o.status === 'NEW').length;
  }, [allOrders]);

  useEffect(() => {
    // Repeating chime for NEW orders
    if (newOrdersCount > 0 && !soundMuted) {
      soundManager.startRepeatingOrderAlert();
    } else {
      soundManager.stopRepeatingOrderAlert();
    }

    // Dynamic browser tab title
    if (typeof document !== 'undefined') {
      if (newOrdersCount > 0) {
        document.title = `(${newOrdersCount}) New orders - DirectDish`;
      } else {
        document.title = 'Live Orders - DirectDish';
      }
    }

    return () => {
      soundManager.stopRepeatingOrderAlert();
    };
  }, [newOrdersCount, soundMuted]);

  // Audio unlock banner handler
  const handleUnlockAudio = async () => {
    const success = await soundManager.unlockAudio();
    if (success) {
      setSoundUnlocked(true);
      toast.success('Audio notifications enabled!');
    }
  };

  const handleToggleMute = () => {
    const nextMuted = soundManager.toggleMute();
    setSoundMuted(nextMuted);
    toast(nextMuted ? 'Audio alerts muted' : 'Audio alerts unmuted');
  };

  // 4. Optimistic UI Status Transition
  const handleStatusTransition = async (
    orderId: string,
    targetStatus: StaffOrder['status'],
    reason?: string
  ) => {
    if (!token) return;

    // Snapshot current state for rollback
    const previousSnapshot = queryClient.getQueryData<StaffOrder[]>(['staff-orders', timeFilter]) || [];

    // Apply optimistic update immediately
    queryClient.setQueryData<StaffOrder[]>(['staff-orders', timeFilter], (prev = []) => {
      return prev.map((order) => {
        if (order.id === orderId) {
          return {
            ...order,
            status: targetStatus,
            rejectReason: reason || order.rejectReason,
            updatedAt: new Date().toISOString(),
          };
        }
        return order;
      });
    });

    try {
      await updateStaffOrderStatus(token, orderId, targetStatus, reason);
      toast.success(`Order marked as ${targetStatus}`);
    } catch (err: unknown) {
      // Rollback on failure
      queryClient.setQueryData(['staff-orders', timeFilter], previousSnapshot);
      const errMsg = err instanceof Error ? err.message : 'Failed to update order status';
      toast.error(`Error: ${errMsg}. Reverted changes.`);
    }
  };

  // Reject modal handler
  const handleConfirmReject = async () => {
    if (!rejectingOrder) return;
    const finalReason = [rejectReasonChip, rejectCustomText.trim()].filter(Boolean).join(' - ');
    if (!finalReason) {
      toast.error('Please specify a reason for rejection.');
      return;
    }

    setIsRejecting(true);
    await handleStatusTransition(rejectingOrder.id, 'REJECTED', finalReason);
    setIsRejecting(false);
    setRejectingOrder(null);
    setRejectReasonChip('');
    setRejectCustomText('');
  };

  // 5. Filter orders by search & time
  const filteredOrders = useMemo(() => {
    return allOrders.filter((order) => {
      // Time filter for last 3 hours
      if (timeFilter === 'last3h') {
        const orderTime = new Date(order.createdAt).getTime();
        const threeHoursAgo = Date.now() - 3 * 3600 * 1000;
        if (orderTime < threeHoursAgo) return false;
      }

      // Search query (table number, order number, item name)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const tableMatch = (order.table?.tableNumber || '').toLowerCase().includes(q);
        const orderNoMatch = String(order.orderNo || '').includes(q);
        const itemMatch = (order.items || []).some((it) => (it.name || '').toLowerCase().includes(q));
        const nameMatch = (order.customerName || '').toLowerCase().includes(q);
        const phoneMatch = (order.customerPhone || '').toLowerCase().includes(q);
        if (!tableMatch && !orderNoMatch && !itemMatch && !nameMatch && !phoneMatch) return false;
      }

      return true;
    });
  }, [allOrders, timeFilter, searchQuery]);

  // Group into 3 live board columns
  const newOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === 'NEW'),
    [filteredOrders]
  );
  const inKitchenOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === 'ACCEPTED' || o.status === 'PREPARING'),
    [filteredOrders]
  );
  const readyOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === 'READY'),
    [filteredOrders]
  );

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-12">
      {/* 80mm Kitchen Thermal Receipt Component (Hidden on screen, visible during print) */}
      <KitchenTicketPrint
        order={printingOrder}
        restaurantName={user?.restaurantName || 'DIRECTDISH'}
        showPrices={true}
      />

      {/* Disconnection Warning Banner */}
      {!isSocketConnected && (
        <div className="bg-destructive text-destructive-foreground px-4 py-2.5 rounded-2xl flex items-center justify-between text-xs font-semibold shadow-soft-sm animate-pulse">
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 flex-shrink-0" />
            <span>Real-time connection interrupted. Catching up via high-speed 5s polling...</span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="h-7 text-[11px] bg-white text-destructive font-bold hover:bg-white/90"
            onClick={() => refetch()}
          >
            Reconnect Now
          </Button>
        </div>
      )}

      {/* Autoplay Audio Enable Banner */}
      {!soundUnlocked && (
        <div className="bg-primary/10 border border-primary/20 text-primary px-4 py-2.5 rounded-2xl flex items-center justify-between text-xs font-medium shadow-soft-xs">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 flex-shrink-0 text-primary" />
            <span>Audio alerts blocked by browser autoplay rules. Tap to enable kitchen sound chimes.</span>
          </div>
          <Button size="sm" className="h-7 text-xs font-bold" onClick={handleUnlockAudio}>
            Enable Sound
          </Button>
        </div>
      )}

      {/* Top Filter and Controls Bar */}
      <div className="bg-card border border-border rounded-3xl p-4 shadow-soft-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Left: Title & Quick Counts */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-soft-xs">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-black text-foreground tracking-tight">Live Order Board</h1>
              {newOrdersCount > 0 && (
                <Badge variant="destructive" className="animate-bounce text-[10px] px-2 py-0.5">
                  {newOrdersCount} New
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Kitchen queue & floor service dispatch</p>
          </div>
        </div>

        {/* Center / Right: Filter controls */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Search Box */}
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search table, #no, item..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search orders by table, order number or item"
              className="w-full bg-muted/50 border border-border rounded-xl py-2 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Time Filter Chips */}
          <div className="inline-flex rounded-xl bg-muted p-0.5 border border-border" role="group" aria-label="Order time filter">
            <button
              onClick={() => setTimeFilter('today')}
              aria-pressed={timeFilter === 'today'}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                timeFilter === 'today'
                  ? 'bg-background text-foreground shadow-soft-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Today
            </button>
            <button
              onClick={() => setTimeFilter('last3h')}
              aria-pressed={timeFilter === 'last3h'}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                timeFilter === 'last3h'
                  ? 'bg-background text-foreground shadow-soft-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Last 3 Hours
            </button>
          </div>

          {/* Auto-print Toggle */}
          <label className="flex items-center gap-2 cursor-pointer bg-muted/60 hover:bg-muted border border-border px-3 py-2 rounded-xl text-xs font-semibold text-foreground transition min-h-[38px]">
            <input
              type="checkbox"
              checked={isAutoPrintEnabled}
              onChange={(e) => setIsAutoPrintEnabled(e.target.checked)}
              aria-label="Toggle auto printing kitchen tickets"
              className="rounded accent-primary w-3.5 h-3.5"
            />
            <Printer className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
            <span className="hidden sm:inline">Auto-Print</span>
          </label>

          {/* Sound Mute/Unmute */}
          <Button
            variant="outline"
            size="icon"
            onClick={handleToggleMute}
            className="rounded-xl h-[38px] w-[38px]"
            title={soundMuted ? 'Unmute alerts' : 'Mute alerts'}
            aria-label={soundMuted ? 'Unmute alerts' : 'Mute alerts'}
          >
            {soundMuted ? (
              <VolumeX className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-primary" aria-hidden="true" />
            )}
          </Button>

          {/* Manual Refresh */}
          <Button
            variant="outline"
            size="icon"
            onClick={() => refetch()}
            className="rounded-xl h-[38px] w-[38px]"
            title="Refresh order queue"
            aria-label="Refresh order queue"
          >
            <RefreshCw className={`w-4 h-4 text-muted-foreground ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Loading Skeleton & Error State */}
      {isError && allOrders.length === 0 ? (
        <ErrorState
          title="Could not load orders"
          message="Failed to retrieve orders from the kitchen server. Please check your network or try refreshing."
          onRetry={() => refetch()}
          retryLabel="Retry"
        />
      ) : isLoading && allOrders.length === 0 ? (
        <OrderBoardSkeleton />
      ) : (
        <>
          {/* ======================================================== */}
          {/* DESKTOP & TABLET VIEW: 3-COLUMN BOARD                   */}
          {/* ======================================================== */}
          <div className="hidden md:grid md:grid-cols-3 gap-4 lg:gap-6 items-start">
            {/* COLUMN 1: NEW ORDERS */}
            <OrderColumn
              title="NEW INCOMING"
              icon={Sparkles}
              count={newOrders.length}
              statusClass="border-rose-500/40 bg-rose-500/5 text-rose-600 dark:text-rose-400"
              badgeClass="bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
              orders={newOrders}
              emptyTitle="No new orders. Relax!"
              emptyDescription="Incoming customer table orders will slide in here with a live chime."
              onTransition={handleStatusTransition}
              onReject={(ord) => setRejectingOrder(ord)}
              onPrint={(ord) => triggerOrderPrint(ord, setPrintingOrder)}
            />

            {/* COLUMN 2: IN KITCHEN (Accepted + Preparing) */}
            <OrderColumn
              title="IN KITCHEN"
              icon={ChefHat}
              count={inKitchenOrders.length}
              statusClass="border-amber-500/40 bg-amber-500/5 text-amber-600 dark:text-amber-400"
              badgeClass="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
              orders={inKitchenOrders}
              emptyTitle="Kitchen is clear"
              emptyDescription="Accepted orders being cooked or prepped will appear here."
              onTransition={handleStatusTransition}
              onReject={(ord) => setRejectingOrder(ord)}
              onPrint={(ord) => triggerOrderPrint(ord, setPrintingOrder)}
            />

            {/* COLUMN 3: READY FOR SERVICE */}
            <OrderColumn
              title="READY TO SERVE"
              icon={ConciergeBell}
              count={readyOrders.length}
              statusClass="border-emerald-500/40 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400"
              badgeClass="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
              orders={readyOrders}
              emptyTitle="No orders ready"
              emptyDescription="Finished kitchen dishes ready to dispatch to tables will show here."
              onTransition={handleStatusTransition}
              onReject={(ord) => setRejectingOrder(ord)}
              onPrint={(ord) => triggerOrderPrint(ord, setPrintingOrder)}
            />
          </div>

          {/* ======================================================== */}
          {/* MOBILE VIEW: TABS WITH COUNT BADGES                     */}
          {/* ======================================================== */}
          <div className="md:hidden">
            <Tabs
              value={mobileTab}
              onValueChange={(val) => setMobileTab(val as 'NEW' | 'KITCHEN' | 'READY')}
              className="w-full"
            >
              <TabsList className="grid grid-cols-3 w-full h-12 p-1 rounded-2xl bg-muted">
                <TabsTrigger
                  value="NEW"
                  className="rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold"
                >
                  <span>New</span>
                  <span className="w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center">
                    {newOrders.length}
                  </span>
                </TabsTrigger>

                <TabsTrigger
                  value="KITCHEN"
                  className="rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold"
                >
                  <span>Kitchen</span>
                  <span className="w-5 h-5 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center">
                    {inKitchenOrders.length}
                  </span>
                </TabsTrigger>

                <TabsTrigger
                  value="READY"
                  className="rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold"
                >
                  <span>Ready</span>
                  <span className="w-5 h-5 rounded-full bg-emerald-500 text-white text-[10px] flex items-center justify-center">
                    {readyOrders.length}
                  </span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="NEW" className="mt-4 space-y-3">
                <OrderList
                  orders={newOrders}
                  emptyTitle="No new orders. Relax!"
                  emptyDescription="Incoming customer table orders will slide in here with a live chime."
                  onTransition={handleStatusTransition}
                  onReject={(ord) => setRejectingOrder(ord)}
                  onPrint={(ord) => triggerOrderPrint(ord, setPrintingOrder)}
                />
              </TabsContent>

              <TabsContent value="KITCHEN" className="mt-4 space-y-3">
                <OrderList
                  orders={inKitchenOrders}
                  emptyTitle="Kitchen is clear"
                  emptyDescription="Accepted orders being cooked or prepped will appear here."
                  onTransition={handleStatusTransition}
                  onReject={(ord) => setRejectingOrder(ord)}
                  onPrint={(ord) => triggerOrderPrint(ord, setPrintingOrder)}
                />
              </TabsContent>

              <TabsContent value="READY" className="mt-4 space-y-3">
                <OrderList
                  orders={readyOrders}
                  emptyTitle="No orders ready"
                  emptyDescription="Finished kitchen dishes ready to dispatch to tables will show here."
                  onTransition={handleStatusTransition}
                  onReject={(ord) => setRejectingOrder(ord)}
                  onPrint={(ord) => triggerOrderPrint(ord, setPrintingOrder)}
                />
              </TabsContent>
            </Tabs>
          </div>
        </>
      )}

      {/* Reject Order Dialog */}
      <Dialog open={!!rejectingOrder} onOpenChange={(open) => !open && setRejectingOrder(null)}>
        <DialogContent className="sm:max-w-md rounded-3xl">
          <DialogHeader>
            <div className="flex items-center gap-2 text-destructive mb-1">
              <AlertTriangle className="w-5 h-5" />
              <DialogTitle className="text-lg font-black text-foreground">
                Reject Order Code: {rejectingOrder?.orderNo}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground">
              Select or enter a reason so the customer understands why this order was declined.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">Quick Reason:</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {['Out of stock', 'Kitchen busy', 'Closing soon'].map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setRejectReasonChip(reason)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition text-center ${
                      rejectReasonChip === reason
                        ? 'bg-destructive/15 border-destructive text-destructive font-bold'
                        : 'bg-muted/50 border-border text-foreground hover:bg-muted'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">Additional note (optional):</label>
              <Textarea
                placeholder="Type additional details or custom reason for table..."
                value={rejectCustomText}
                onChange={(e) => setRejectCustomText(e.target.value)}
                rows={2}
                className="text-xs rounded-xl"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setRejectingOrder(null)}
              className="rounded-xl text-xs font-semibold"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isRejecting || (!rejectReasonChip && !rejectCustomText.trim())}
              onClick={handleConfirmReject}
              className="rounded-xl text-xs font-bold"
            >
              {isRejecting ? 'Rejecting...' : 'Confirm Reject'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------------------
// Sub-components: OrderColumn & OrderList & OrderCard
// ---------------------------------------------------------------------------------------

interface OrderColumnProps {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  count: number;
  statusClass: string;
  badgeClass: string;
  orders: StaffOrder[];
  emptyTitle: string;
  emptyDescription: string;
  onTransition: (orderId: string, toStatus: StaffOrder['status']) => void;
  onReject: (order: StaffOrder) => void;
  onPrint: (order: StaffOrder) => void;
}

function OrderColumn({
  title,
  icon: Icon,
  count,
  statusClass,
  badgeClass,
  orders,
  emptyTitle,
  emptyDescription,
  onTransition,
  onReject,
  onPrint,
}: OrderColumnProps) {
  return (
    <div className="space-y-3">
      {/* Column Header */}
      <div className={`p-3 rounded-2xl border flex items-center justify-between ${statusClass}`}>
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4" />
          <h2 className="font-black text-xs uppercase tracking-wider">{title}</h2>
        </div>
        <Badge variant="outline" className={`font-black text-xs px-2 py-0.5 ${badgeClass}`}>
          {count}
        </Badge>
      </div>

      {/* Orders List */}
      <OrderList
        orders={orders}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        onTransition={onTransition}
        onReject={onReject}
        onPrint={onPrint}
      />
    </div>
  );
}

interface OrderListProps {
  orders: StaffOrder[];
  emptyTitle: string;
  emptyDescription: string;
  onTransition: (orderId: string, toStatus: StaffOrder['status']) => void;
  onReject: (order: StaffOrder) => void;
  onPrint: (order: StaffOrder) => void;
}

function OrderList({
  orders,
  emptyTitle,
  emptyDescription,
  onTransition,
  onReject,
  onPrint,
}: OrderListProps) {
  if (orders.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        className="p-8 border-border bg-card/60"
      />
    );
  }

  return (
    <div className="space-y-3">
      <AnimatePresence initial={false}>
        {orders.map((order) => (
          <motion.div
            key={order.id}
            initial={{ opacity: 0, y: -16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.25 }}
          >
            <OrderCard
              order={order}
              onTransition={onTransition}
              onReject={onReject}
              onPrint={onPrint}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

interface OrderCardProps {
  order: StaffOrder;
  onTransition: (orderId: string, toStatus: StaffOrder['status']) => void;
  onReject: (order: StaffOrder) => void;
  onPrint: (order: StaffOrder) => void;
}

function OrderCard({ order, onTransition, onReject, onPrint }: OrderCardProps) {
  const { text: elapsedText, urgency } = getElapsedInfo(order.createdAt, order.status);

  // Determine urgency timer badge style
  let timerBadgeClass = 'text-muted-foreground bg-muted border-border';
  if (urgency === 'amber') {
    timerBadgeClass =
      'text-amber-700 bg-amber-500/15 border-amber-500/30 dark:text-amber-300 font-bold animate-pulse';
  } else if (urgency === 'red') {
    timerBadgeClass =
      'text-rose-700 bg-rose-500/15 border-rose-500/30 dark:text-rose-300 font-black animate-pulse';
  }

  // Card border highlight for new orders
  const cardBorderClass =
    order.status === 'NEW'
      ? urgency === 'red'
        ? 'border-2 border-rose-500/80 shadow-soft-lg shadow-rose-500/10'
        : urgency === 'amber'
        ? 'border-2 border-amber-500/80 shadow-soft-lg shadow-amber-500/10'
        : 'border-2 border-primary/70 shadow-soft-md shadow-primary/10'
      : order.status === 'PREPARING'
      ? 'border border-amber-500/40 bg-card'
      : order.status === 'READY'
      ? 'border-2 border-emerald-500/60 shadow-soft-md shadow-emerald-500/10'
      : 'border border-border bg-card';

  return (
    <div
      className={`rounded-2xl p-4 space-y-3.5 bg-card transition-all ${cardBorderClass}`}
    >
      {/* Top Header: Table & Order Number & Elapsed Time */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl font-black text-foreground tracking-tight">
              {order.table?.tableNumber?.toLowerCase().startsWith('table')
                ? order.table.tableNumber
                : `Table ${order.table?.tableNumber || '?'}`}
            </span>
            <span className="text-xs font-mono font-bold bg-muted text-foreground px-2 py-0.5 rounded-lg border border-border">
              Order Code: {order.orderNo}
            </span>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full border mt-1.5 ${timerBadgeClass}`}
          >
            <Clock className="w-3 h-3 flex-shrink-0" />
            <span>{elapsedText}</span>
          </div>

          {(order.customerName || order.customerPhone) && (
            <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground bg-muted/70 px-2 py-1 rounded-lg border border-border/70 max-w-fit">
              <User className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="font-bold text-foreground truncate max-w-[120px]">{order.customerName || 'Guest'}</span>
              {order.customerPhone && (
                <>
                  <span className="text-muted-foreground/60">•</span>
                  <Phone className="w-3 h-3 text-muted-foreground shrink-0" />
                  <span className="font-mono text-muted-foreground">{order.customerPhone}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Estimated Total */}
        <div className="text-right flex-shrink-0">
          <div className="text-sm font-black text-foreground">
            <Money paise={order.total} />
          </div>
          <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
            Estimate
          </div>
        </div>
      </div>

      {/* Items List */}
      <div className="bg-muted/40 rounded-xl p-3 border border-border/70 space-y-2 text-xs">
        {(order.items || []).map((it) => (
          <div key={it.id} className="space-y-1">
            <div className="flex justify-between items-start">
              <div>
                <span className="font-extrabold text-foreground mr-1.5">{it.quantity}×</span>
                <span className="font-medium text-foreground">{it.name}</span>
              </div>
            </div>

            {/* Item-specific kitchen note highlighted in yellow box */}
            {it.notes && (
              <div className="bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 rounded-lg p-2 text-xs font-medium">
                Note: {it.notes}
              </div>
            )}
          </div>
        ))}

        {/* Customer Order Note highlighted in yellow box */}
        {order.customerNote && (
          <div className="pt-2 border-t border-border/80">
            <div className="bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 rounded-lg p-2 text-xs font-medium">
              Special request: &quot;{order.customerNote}&quot;
            </div>
          </div>
        )}
      </div>

      {/* Primary Action Button (Full-width workflow transition) */}
      <div className="space-y-2 pt-0.5">
        {order.status === 'NEW' && (
          <div className="grid grid-cols-3 gap-2">
            <Button
              className="col-span-2 py-3 h-auto font-black text-xs sm:text-sm bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-soft-sm active:scale-95 transition"
              onClick={() => onTransition(order.id, 'ACCEPTED')}
            >
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
              Accept
            </Button>
            <Button
              variant="destructive"
              className="py-3 h-auto font-bold text-xs rounded-xl active:scale-95 transition"
              onClick={() => onReject(order)}
            >
              <XCircle className="w-4 h-4 mr-1" />
              Reject
            </Button>
          </div>
        )}

        {order.status === 'ACCEPTED' && (
          <Button
            className="w-full py-3 h-auto font-black text-xs sm:text-sm bg-amber-600 hover:bg-amber-500 text-white rounded-xl shadow-soft-sm active:scale-95 transition"
            onClick={() => onTransition(order.id, 'PREPARING')}
          >
            <Play className="w-4 h-4 mr-1.5" />
            Start Preparing
          </Button>
        )}

        {order.status === 'PREPARING' && (
          <Button
            className="w-full py-3 h-auto font-black text-xs sm:text-sm bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-soft-sm active:scale-95 transition"
            onClick={() => onTransition(order.id, 'READY')}
          >
            <Check className="w-4 h-4 mr-1.5" />
            Mark Ready
          </Button>
        )}

        {order.status === 'READY' && (
          <Button
            className="w-full py-3 h-auto font-black text-xs sm:text-sm bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-soft-sm active:scale-95 transition"
            onClick={() => onTransition(order.id, 'SERVED')}
          >
            <CheckCircle2 className="w-4 h-4 mr-1.5" />
            Mark Served
          </Button>
        )}

        {/* Thermal Print Slip Button */}
        <Button
          variant="outline"
          size="sm"
          className="w-full h-8 text-xs font-semibold rounded-lg text-muted-foreground hover:text-foreground"
          onClick={() => onPrint(order)}
        >
          <Printer className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
          Print Ticket (80mm)
        </Button>
      </div>
    </div>
  );
}
