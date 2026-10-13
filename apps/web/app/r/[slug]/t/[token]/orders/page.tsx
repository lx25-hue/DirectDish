'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  CheckCircle2,
  Flame,
  ChefHat,
  UtensilsCrossed,
  AlertTriangle,
  XCircle,
  ArrowLeft,
  Plus,
  RefreshCw,
  WifiOff,
  Radio,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';

import {
  fetchTableOrders,
  fetchTableOrdersSince,
  cancelCustomerOrder,
  fetchPublicMenu,
  TableSessionOrder,
  TableSessionOrderItem,
  OrderStatus,
  PublicMenuResponse,
} from '@/lib/api';
import { getCustomerSocket, disconnectCustomerSocket } from '@/lib/socket';
import { subscribeRealtimeEvent } from '@/lib/realtime-channel';
import { RestaurantThemeProvider } from '@/components/RestaurantThemeProvider';
import { Money } from '@/components/ui-kit/Money';
import { EmptyState } from '@/components/ui-kit/EmptyState';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';

// Define the 5-step visual pipeline
const STEPS: Array<{
  key: OrderStatus;
  label: string;
  icon: React.ElementType;
}> = [
  { key: 'NEW', label: 'New', icon: Clock },
  { key: 'ACCEPTED', label: 'Accepted', icon: CheckCircle2 },
  { key: 'PREPARING', label: 'Preparing', icon: Flame },
  { key: 'READY', label: 'Ready', icon: ChefHat },
  { key: 'SERVED', label: 'Served', icon: UtensilsCrossed },
];

function getStepIndex(status: OrderStatus): number {
  switch (status) {
    case 'NEW':
      return 0;
    case 'ACCEPTED':
      return 1;
    case 'PREPARING':
      return 2;
    case 'READY':
      return 3;
    case 'SERVED':
      return 4;
    default:
      return -1;
  }
}

function getStatusDetails(status: OrderStatus, tableNumber: string) {
  switch (status) {
    case 'NEW':
      return {
        title: 'Order Received',
        subtitle: 'Waiting for the kitchen team to confirm and accept',
        accentColor: 'text-blue-600 dark:text-blue-400',
        bgColor: 'bg-blue-50 dark:bg-blue-950/30',
        borderColor: 'border-blue-200 dark:border-blue-900/50',
      };
    case 'ACCEPTED':
      return {
        title: 'Order Confirmed',
        subtitle: 'The kitchen has accepted your ticket and scheduled prep',
        accentColor: 'text-indigo-600 dark:text-indigo-400',
        bgColor: 'bg-indigo-50 dark:bg-indigo-950/30',
        borderColor: 'border-indigo-200 dark:border-indigo-900/50',
      };
    case 'PREPARING':
      return {
        title: 'Your food is being prepared',
        subtitle: 'The chef is currently cooking your dishes with care',
        accentColor: 'text-amber-600 dark:text-amber-400',
        bgColor: 'bg-amber-50 dark:bg-amber-950/30',
        borderColor: 'border-amber-200 dark:border-amber-900/50',
      };
    case 'READY':
      return {
        title: 'Ready! It will be served shortly',
        subtitle: `Dishes are freshly plated and heading to Table #${tableNumber}`,
        accentColor: 'text-emerald-600 dark:text-emerald-400',
        bgColor: 'bg-emerald-50 dark:bg-emerald-950/30',
        borderColor: 'border-emerald-200 dark:border-emerald-900/50',
      };
    case 'SERVED':
      return {
        title: 'Order Served',
        subtitle: 'Bon appétit! We hope you enjoy your meal',
        accentColor: 'text-slate-600 dark:text-slate-400',
        bgColor: 'bg-slate-50 dark:bg-slate-900/40',
        borderColor: 'border-slate-200 dark:border-slate-800',
      };
    case 'REJECTED':
      return {
        title: 'Order Could Not Be Accepted',
        subtitle: 'The kitchen had to decline this ticket',
        accentColor: 'text-destructive',
        bgColor: 'bg-destructive/10',
        borderColor: 'border-destructive/30',
      };
    case 'CANCELLED':
      return {
        title: 'Order Cancelled',
        subtitle: 'Cancelled upon your request',
        accentColor: 'text-muted-foreground',
        bgColor: 'bg-muted/50',
        borderColor: 'border-border',
      };
    default:
      return {
        title: 'Order In Progress',
        subtitle: 'Status update pending',
        accentColor: 'text-primary',
        bgColor: 'bg-primary/10',
        borderColor: 'border-primary/20',
      };
  }
}

interface OrderProgressStepperProps {
  status: OrderStatus;
}

function OrderProgressStepper({ status }: OrderProgressStepperProps) {
  const currentIndex = getStepIndex(status);

  // If rejected or cancelled, don't show normal pipeline
  if (currentIndex === -1) return null;

  return (
    <div className="pt-2 pb-1">
      <div className="relative flex items-center justify-between">
        {/* Continuous background track */}
        <div className="absolute left-4 right-4 top-1/2 -translate-y-1/2 h-1 bg-muted -z-0" />

        {/* Filled active track */}
        <div
          className="absolute left-4 top-1/2 -translate-y-1/2 h-1 bg-primary transition-all duration-500 -z-0"
          style={{
            width: `${Math.min(100, (currentIndex / (STEPS.length - 1)) * 90)}%`,
          }}
        />

        {STEPS.map((step, idx) => {
          const isPassed = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          const StepIcon = step.icon;

          return (
            <div key={step.key} className="flex flex-col items-center z-10">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                  isCurrent
                    ? 'bg-primary text-primary-foreground shadow-soft-md ring-4 ring-primary/20 animate-pulse scale-110'
                    : isPassed
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-card text-muted-foreground border-2 border-border'
                }`}
              >
                {isPassed ? (
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                ) : (
                  <StepIcon className="w-3.5 h-3.5" />
                )}
              </div>
              <span
                className={`text-[10px] mt-1.5 font-bold transition-colors text-center ${
                  isCurrent
                    ? 'text-primary font-black scale-105'
                    : isPassed
                    ? 'text-foreground font-semibold'
                    : 'text-muted-foreground font-medium'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function TableOrdersPage() {
  const params = useParams();
  const router = useRouter();
  const slug = (params.slug as string) || '';
  const token = (params.token as string) || '';

  const [menuMeta, setMenuMeta] = useState<PublicMenuResponse | null>(null);
  const [orders, setOrders] = useState<TableSessionOrder[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [tableNumber, setTableNumber] = useState<string>('');
  const [restaurantName, setRestaurantName] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [isPolling, setIsPolling] = useState(false);

  // Stored access tokens mapping: orderId -> accessToken
  const [orderAccessTokens, setOrderAccessTokens] = useState<Record<string, string>>({});

  // Cancel order confirmation dialog
  const [orderToCancel, setOrderToCancel] = useState<TableSessionOrder | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const ordersCursorRef = useRef<string | null>(null);

  // 1. Load stored access tokens
  useEffect(() => {
    if (typeof window === 'undefined' || !slug || !token) return;
    try {
      const stored = localStorage.getItem(`directdish_tokens_${slug}_${token}`);
      if (stored) {
        setOrderAccessTokens(JSON.parse(stored));
      }
    } catch {}
  }, [slug, token]);

  // 2. Fetch Menu & Settings metadata (for branding & showPrices)
  useEffect(() => {
    if (!slug || !token) return;
    fetchPublicMenu(slug, token)
      .then((data) => setMenuMeta(data))
      .catch(() => {});
  }, [slug, token]);

  // 3. Initial Load of Table Orders
  const loadOrders = useCallback(async () => {
    if (!slug || !token) return;
    setIsLoading(true);
    try {
      const res = await fetchTableOrders(slug, token);
      setRestaurantName(res.restaurantName);
      setTableNumber(res.tableNumber);
      if (res.session) {
        setSessionId(res.session.id);
      }
      if (res.orders) {
        // Sort newest first
        const sorted = [...res.orders].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setOrders(sorted);
        if (res.nextCursor) {
          ordersCursorRef.current = res.nextCursor;
        }
      }
    } catch (err) {
      console.error('Error fetching table orders:', err);
    } finally {
      setIsLoading(false);
    }
  }, [slug, token]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // 4. Live Updates via Socket.IO with 5-second polling fallback
  useEffect(() => {
    if (!sessionId || !token || !slug) return;

    const socket = getCustomerSocket(sessionId, token, slug);

    socket.on('connect', () => {
      setIsLiveConnected(true);
      socket.emit('join-session', { sessionId, tableToken: token, slug });
    });

    socket.on('disconnect', () => {
      setIsLiveConnected(false);
    });

    socket.on('order.updated', (updatedOrder: any) => {
      setOrders((prev) => {
        const idx = prev.findIndex((o) => o.id === updatedOrder.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], ...updatedOrder };
          return next;
        }
        return [updatedOrder, ...prev];
      });

      toast.info(`Order Code: ${updatedOrder.orderNo || ''} is now ${updatedOrder.status}`);
    });

    socket.on('order.created', (newOrder: any) => {
      setOrders((prev) => {
        if (prev.some((o) => o.id === newOrder.id)) return prev;
        return [newOrder, ...prev];
      });
      toast.success(`Order Code: ${newOrder.orderNo || ''} registered`);
    });

    // 5-second polling interval fallback when socket is disconnected or to guarantee freshness
    const pollInterval = setInterval(async () => {
      setIsPolling(true);
      try {
        const res = await fetchTableOrdersSince(slug, token, ordersCursorRef.current);
        if (res.orders && res.orders.length > 0) {
          setOrders((prev) => {
            const map = new Map(prev.map((o) => [o.id, o]));
            for (const incoming of res.orders) {
              map.set(incoming.id, incoming);
            }
            return Array.from(map.values()).sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
          });
        }
        if (res.nextCursor) {
          ordersCursorRef.current = res.nextCursor;
        }
      } catch {
      } finally {
        setIsPolling(false);
      }
    }, 5000);

    return () => {
      clearInterval(pollInterval);
      disconnectCustomerSocket();
      setIsLiveConnected(false);
    };
  }, [sessionId, token, slug]);

  // Universal cross-terminal realtime sync (Accept / Prep / Ready / Served / Reject)
  useEffect(() => {
    const unsub = subscribeRealtimeEvent((event) => {
      if (event.type === 'ORDER_UPDATED' && event.orderId) {
        setOrders((prev) => {
          const idx = prev.findIndex((o) => o.id === event.orderId || o.orderNo === event.order?.orderNo);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = {
              ...next[idx],
              status: (event.status || next[idx].status) as any,
              rejectReason: event.reason !== undefined ? event.reason : next[idx].rejectReason,
            };
            return next;
          }
          return prev;
        });

        if (event.status === 'ACCEPTED') {
          toast.info('Order Confirmed! Kitchen scheduled preparation.');
        } else if (event.status === 'PREPARING') {
          toast.info('Chef is now cooking your dishes!');
        } else if (event.status === 'READY') {
          toast.success('Food is ready! Heading to your table now.');
        } else if (event.status === 'SERVED') {
          toast.success('Order served. Enjoy your meal!');
        } else if (event.status === 'REJECTED') {
          toast.error(`Order declined: ${event.reason || 'Item unavailable'}`);
        }
      } else if (event.type === 'ORDER_CREATED' && event.customerOrder) {
        if (!event.slug || event.slug === slug) {
          setOrders((prev) => {
            if (prev.some((o) => o.id === event.customerOrder.id)) return prev;
            return [event.customerOrder, ...prev];
          });
        }
      }
    });

    return () => unsub();
  }, [slug]);

  // 5. Handle Cancel Order
  const confirmCancelOrder = async () => {
    if (!orderToCancel) return;

    const accessToken = orderAccessTokens[orderToCancel.id];
    if (!accessToken) {
      toast.error('Missing authorization token for this order.');
      setOrderToCancel(null);
      return;
    }

    setIsCancelling(true);
    try {
      await cancelCustomerOrder(orderToCancel.id, accessToken, 'Cancelled by customer');
      toast.success(`Order Code: ${orderToCancel.orderNo} was cancelled.`);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderToCancel.id
            ? { ...o, status: 'CANCELLED', cancelledBy: 'CUSTOMER' }
            : o
        )
      );
    } catch (err: any) {
      toast.error(err.message || 'Unable to cancel order.');
    } finally {
      setIsCancelling(false);
      setOrderToCancel(null);
    }
  };

  const showPrices = menuMeta?.restaurant?.settings?.showPricesToCustomer !== false;
  const brandColor = menuMeta?.restaurant?.settings?.brandColor;
  const activeTableNum = tableNumber || menuMeta?.table?.tableNumber || '?';
  const activeRestName = restaurantName || menuMeta?.restaurant?.name || 'Restaurant';

  return (
    <RestaurantThemeProvider brandColor={brandColor}>
      <div className="min-h-screen bg-background text-foreground font-sans pb-32 selection:bg-primary/20">
        {/* ========================================================================= */}
        {/* HEADER: Back to Menu, Table #7 Title, Live / Reconnecting Status Chip     */}
        {/* ========================================================================= */}
        <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-md border-b border-border shadow-soft-xs px-4 py-3">
          <div className="max-w-md mx-auto flex items-center justify-between gap-3">
            <Link
              href={`/r/${slug}/t/${token}`}
              className="inline-flex items-center gap-1.5 p-2 -ml-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted active:scale-95 transition-all text-xs font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Menu</span>
            </Link>

            <div className="text-center">
              <h1 className="font-extrabold text-base text-foreground leading-tight">
                Your Orders
              </h1>
              <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground font-medium">
                <span>Table #{activeTableNum}</span>
                <span>·</span>
                <span className="truncate max-w-[120px]">{activeRestName}</span>
              </div>
            </div>

            {/* Connection Status Chip */}
            <div className="flex items-center">
              {isLiveConnected ? (
                <div
                  title="Live realtime connection active"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold border border-emerald-500/20"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Live</span>
                </div>
              ) : (
                <div
                  title="Polling in background every 5 seconds"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-bold border border-amber-500/20"
                >
                  <RefreshCw className={`w-3 h-3 ${isPolling ? 'animate-spin' : ''}`} />
                  <span>Reconnecting…</span>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ========================================================================= */}
        {/* MAIN BODY: Skeleton / Empty State / Orders List                           */}
        {/* ========================================================================= */}
        <main className="max-w-md mx-auto px-4 py-4 space-y-4">
          {isLoading ? (
            <div className="space-y-4 pt-2">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="p-5 rounded-3xl bg-card border border-border space-y-4 shadow-soft"
                >
                  <div className="flex justify-between items-center">
                    <Skeleton className="h-5 w-28" />
                    <Skeleton className="h-5 w-20 rounded-full" />
                  </div>
                  <Skeleton className="h-10 w-full rounded-2xl" />
                  <Skeleton className="h-16 w-full rounded-2xl" />
                  <div className="pt-2 border-t border-border flex justify-between">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-8 w-20 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="pt-8">
              <EmptyState
                icon={UtensilsCrossed}
                title={`No active orders at Table #${activeTableNum}`}
                description="You don't have any placed orders yet in this session. Tap below to view our menu and order dishes."
                action={{
                  label: 'Browse menu',
                  onClick: () => router.push(`/r/${slug}/t/${token}`),
                }}
              />
            </div>
          ) : (
            <div className="space-y-4">
              <AnimatePresence initial={false}>
                {orders.map((order) => {
                  const details = getStatusDetails(order.status, activeTableNum);
                  const isNew = order.status === 'NEW';
                  const isRejected = order.status === 'REJECTED';
                  const isCancelled = order.status === 'CANCELLED';

                  return (
                    <motion.div
                      key={order.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.2 }}
                      className={`p-4 sm:p-5 rounded-3xl border shadow-soft transition-all space-y-4 ${
                        isRejected
                          ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/50'
                          : isCancelled
                          ? 'bg-muted/40 border-border opacity-75'
                          : 'bg-card border-border'
                      }`}
                    >
                      {/* Top Bar: Order Number & Time */}
                      <div className="flex items-center justify-between pb-3 border-b border-border/80">
                        <div>
                          <div className="text-sm font-black text-foreground tracking-tight">
                            Order Code: {order.orderNo}
                          </div>
                          <div className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5 mt-0.5">
                            <Clock className="w-3 h-3" />
                            <span>
                              {new Date(order.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </div>

                        {/* Status Chip */}
                        <div
                          className={`px-3 py-1 rounded-full text-xs font-black border uppercase tracking-wider ${details.bgColor} ${details.accentColor} ${details.borderColor}`}
                        >
                          {order.status}
                        </div>
                      </div>

                      {/* Big Friendly State Headline */}
                      <div className={`p-3.5 rounded-2xl border ${details.bgColor} ${details.borderColor} space-y-0.5`}>
                        <h3 className={`text-base font-black ${details.accentColor}`}>
                          {details.title}
                        </h3>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {details.subtitle}
                        </p>
                      </div>

                      {/* Rejection Notice Banner */}
                      {isRejected && order.rejectReason && (
                        <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs space-y-1">
                          <div className="font-bold flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                            <span>Restaurant Note:</span>
                          </div>
                          <p className="pl-5 leading-relaxed font-medium">
                            "{order.rejectReason}"
                          </p>
                        </div>
                      )}

                      {/* 5-Step Visual Progress Tracker */}
                      {!isRejected && !isCancelled && (
                        <OrderProgressStepper status={order.status} />
                      )}

                      {/* Items List */}
                      <div className="space-y-2 pt-1 border-t border-border/80 text-xs">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Dishes ({order.items.reduce((s, i) => s + i.quantity, 0)})
                        </div>

                        <div className="space-y-2">
                          {order.items.map((item: TableSessionOrderItem, idx: number) => (
                            <div key={idx} className="flex justify-between items-start">
                              <span className="font-medium text-foreground">
                                <span className="font-black text-primary mr-1.5">
                                  {item.quantity}×
                                </span>
                                {item.name}
                                {item.notes && (
                                  <span className="block text-[11px] text-muted-foreground italic font-normal">
                                    Note: "{item.notes}"
                                  </span>
                                )}
                              </span>

                              {showPrices && (
                                <span className="font-bold text-muted-foreground ml-3 flex-shrink-0">
                                  <Money paise={item.price * item.quantity} />
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Customer Note if provided */}
                      {order.customerNote && (
                        <div className="p-2.5 rounded-xl bg-muted/60 text-[11px] text-muted-foreground italic">
                          Table Note: "{order.customerNote}"
                        </div>
                      )}

                      {/* Card Footer: Total & "Cancel order" button */}
                      <div className="pt-3 border-t border-border flex items-center justify-between gap-3">
                        {showPrices ? (
                          <div className="text-xs">
                            <span className="text-muted-foreground">Estimated Total: </span>
                            <span className="font-black text-sm text-foreground">
                              <Money paise={order.total} />
                            </span>
                          </div>
                        ) : (
                          <div />
                        )}

                        {/* "Cancel order" button ONLY while NEW */}
                        {isNew && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setOrderToCancel(order)}
                            className="h-8 px-3 rounded-xl font-bold text-xs shadow-soft-xs active:scale-95 transition-all"
                          >
                            Cancel order
                          </Button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </main>

        {/* ========================================================================= */}
        {/* FIXED PROMINENT "ORDER MORE" BUTTON AT THE BOTTOM                         */}
        {/* ========================================================================= */}
        <div className="fixed bottom-0 inset-x-0 z-40 p-3 sm:p-4 bg-card/95 backdrop-blur-md border-t border-border shadow-soft-xl">
          <div className="max-w-md mx-auto">
            <Button
              onClick={() => router.push(`/r/${slug}/t/${token}`)}
              className="w-full h-12 sm:h-14 rounded-2xl font-black text-sm sm:text-base shadow-soft-lg hover:shadow-soft-xl active:scale-[0.99] transition-all flex items-center justify-center gap-2"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
              <span>Order more dishes</span>
            </Button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* CANCEL ORDER CONFIRMATION DIALOG                                          */}
        {/* ========================================================================= */}
        <Dialog
          open={!!orderToCancel}
          onOpenChange={(open) => !open && !isCancelling && setOrderToCancel(null)}
        >
          <DialogContent className="max-w-xs sm:max-w-sm rounded-3xl p-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <DialogHeader className="space-y-1.5 text-center sm:text-center">
              <DialogTitle className="text-lg font-black text-foreground">
                Cancel Order Code: {orderToCancel?.orderNo}?
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                Are you sure you want to cancel this order? Once the kitchen accepts your ticket, it cannot be cancelled.
              </DialogDescription>
            </DialogHeader>

            <DialogFooter className="pt-4 flex flex-col sm:flex-row gap-2">
              <Button
                variant="outline"
                disabled={isCancelling}
                onClick={() => setOrderToCancel(null)}
                className="w-full sm:w-auto flex-1 rounded-xl font-bold"
              >
                Keep Order
              </Button>
              <Button
                variant="destructive"
                disabled={isCancelling}
                onClick={confirmCancelOrder}
                className="w-full sm:w-auto flex-1 rounded-xl font-black gap-1.5"
              >
                {isCancelling ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Cancelling…</span>
                  </>
                ) : (
                  <span>Yes, Cancel</span>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </RestaurantThemeProvider>
  );
}
