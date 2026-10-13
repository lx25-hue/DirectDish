'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChefHat,
  Clock,
  Play,
  Check,
  CheckCircle2,
  RefreshCw,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Maximize2,
  Minimize2,
  Flame,
  AlertTriangle,
  Search,
  Eye,
  EyeOff,
  X,
  ArrowLeft,
  SlidersHorizontal,
  Ban,
  Sparkles,
  Layers,
  LogOut,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth, AuthProvider } from '@/lib/auth';
import {
  StaffOrder,
  StaffMenuItem,
  fetchStaffOrders,
  fetchStaffOrdersSince,
  updateStaffOrderStatus,
  fetchMenuItems,
  toggleMenuItemAvailability,
} from '@/lib/staff-api';
import { getStaffSocket, disconnectStaffSocket } from '@/lib/staff-socket';
import { subscribeRealtimeEvent } from '@/lib/realtime-channel';
import { soundManager, isSoundEnabled, setSoundEnabled } from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

// Helper to format live ticket elapsed time
function formatElapsed(createdAt: string, nowTs: number) {
  const diffSec = Math.max(0, Math.floor((nowTs - new Date(createdAt).getTime()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  const timeStr = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

  let urgency: 'normal' | 'amber' | 'red' = 'normal';
  if (mins >= 20) {
    urgency = 'red';
  } else if (mins >= 10) {
    urgency = 'amber';
  }

  return { timeStr, mins, urgency };
}

function KitchenDisplayContent() {
  const { user, token, logout, isLoading } = useAuth();
  const router = useRouter();

  // Orders queue
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [isSocketConnected, setIsSocketConnected] = useState(true);
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(null);

  // Time ticker (updates every second for live timers)
  const [nowTs, setNowTs] = useState<number>(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowTs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Audio / Sound state
  const [soundMuted, setSoundMuted] = useState(!isSoundEnabled());
  const [audioUnlocked, setAudioUnlocked] = useState(false);

  // Screen Wake-Lock state
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<any>(null);

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false);

  // "Sold Out" (86) Quick Drawer/Dialog state
  const [isSoldOutOpen, setIsSoldOutOpen] = useState(false);
  const [menuItems, setMenuItems] = useState<StaffMenuItem[]>([]);
  const [menuSearch, setMenuSearch] = useState('');
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);

  // Filter: 'all' | 'to-cook' | 'cooking' | 'ready'
  const [filterMode, setFilterMode] = useState<'all' | 'to-cook' | 'cooking' | 'ready'>('all');
  const cursorRef = useRef<string | null>(null);

  // ── 1. Automatic Screen Wake-Lock ──
  const requestWakeLock = useCallback(async () => {
    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      try {
        wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
        setWakeLockActive(true);
        wakeLockRef.current.addEventListener('release', () => {
          setWakeLockActive(false);
        });
      } catch {
        setWakeLockActive(false);
      }
    }
  }, []);

  useEffect(() => {
    requestWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
      }
    };
  }, [requestWakeLock]);

  // ── 2. Fullscreen Toggle ──
  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Browser restricted fullscreen
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // ── 3. Audio unlock ──
  const handleUnlockAudio = async () => {
    const ok = await soundManager.unlockAudio();
    if (ok) {
      setAudioUnlocked(true);
      toast.success('Kitchen alert chime active');
    }
  };

  const handleToggleSound = () => {
    if (!audioUnlocked) {
      handleUnlockAudio();
    }
    const nextMuted = !soundMuted;
    setSoundMuted(nextMuted);
    setSoundEnabled(!nextMuted);
    if (!nextMuted) {
      soundManager.playKitchenChime();
    }
  };

  // ── 4. Fetch Kitchen Orders ──
  const loadKitchenOrders = useCallback(async () => {
    if (!token) return;
    try {
      setIsDataLoading(true);
      const data = await fetchStaffOrders(token);
      // Kitchen orders: only active tickets (NEW, ACCEPTED, PREPARING, READY)
      const kitchenOrders = data.filter((o) =>
        ['NEW', 'ACCEPTED', 'PREPARING', 'READY'].includes(o.status)
      );
      setOrders(kitchenOrders);
      if (kitchenOrders.length > 0) {
        cursorRef.current = `${kitchenOrders[0].updatedAt}_${kitchenOrders[0].id}`;
      }
    } catch (err) {
      console.error('Failed to load kitchen tickets:', err);
    } finally {
      setIsDataLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadKitchenOrders();
  }, [loadKitchenOrders]);

  // ── 5. Fetch Menu Items for Sold Out Dialog ──
  const loadMenu = useCallback(async () => {
    if (!token) return;
    try {
      const items = await fetchMenuItems(token);
      setMenuItems(items);
    } catch {}
  }, [token]);

  useEffect(() => {
    if (isSoldOutOpen) loadMenu();
  }, [isSoldOutOpen, loadMenu]);

  // Toggle Sold Out (86) item
  const handleToggleItemAvail = async (item: StaffMenuItem) => {
    if (!token) return;
    setTogglingItemId(item.id);
    const newAvail = !item.isAvailable;

    // Optimistic
    setMenuItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, isAvailable: newAvail } : i))
    );

    try {
      await toggleMenuItemAvailability(token, item.id);
      toast.success(`"${item.name}" marked as ${newAvail ? 'Available' : 'Sold Out (86)'}`);
    } catch {
      // Rollback
      setMenuItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, isAvailable: item.isAvailable } : i))
      );
      toast.error('Failed to update item availability');
    } finally {
      setTogglingItemId(null);
    }
  };

  // ── 6. Socket.IO & 5s Polling Fallback ──
  useEffect(() => {
    if (!token) return;

    const socket = getStaffSocket(token);

    const onConnect = () => setIsSocketConnected(true);
    const onDisconnect = () => setIsSocketConnected(false);

    const onOrderCreated = (newOrder: StaffOrder) => {
      setOrders((prev) => {
        if (prev.some((o) => o.id === newOrder.id)) return prev;
        return [...prev, newOrder];
      });

      if (!soundMuted) {
        soundManager.playKitchenChime();
      }
      toast.info(`🔔 New order #${newOrder.orderNo} for ${newOrder.table?.tableNumber || 'Table'}`);
    };

    const onOrderUpdated = (updated: StaffOrder) => {
      setOrders((prev) => {
        // If served, rejected, or cancelled, remove from kitchen board
        if (['SERVED', 'REJECTED', 'CANCELLED'].includes(updated.status)) {
          return prev.filter((o) => o.id !== updated.id);
        }

        const idx = prev.findIndex((o) => o.id === updated.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = updated;
          return next;
        }
        return [...prev, updated];
      });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('order.created', onOrderCreated);
    socket.on('order.updated', onOrderUpdated);

    // Polling fallback
    const pollInterval = setInterval(async () => {
      if (!token) return;
      try {
        const res = await fetchStaffOrdersSince(token, cursorRef.current);
        if (res.orders && res.orders.length > 0) {
          setOrders((prev) => {
            const next = [...prev];
            let hasNew = false;
            for (const order of res.orders) {
              if (['SERVED', 'REJECTED', 'CANCELLED'].includes(order.status)) {
                const idx = next.findIndex((o) => o.id === order.id);
                if (idx >= 0) next.splice(idx, 1);
                continue;
              }
              const idx = next.findIndex((o) => o.id === order.id);
              if (idx >= 0) {
                next[idx] = order;
              } else {
                next.push(order);
                hasNew = true;
              }
            }
            if (hasNew && !soundMuted) {
              soundManager.playKitchenChime();
            }
            return next;
          });
        }
        if (res.nextCursor) {
          cursorRef.current = res.nextCursor;
        }
      } catch {}
    }, 5000);

    return () => {
      clearInterval(pollInterval);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('order.created', onOrderCreated);
      socket.off('order.updated', onOrderUpdated);
      disconnectStaffSocket();
    };
  }, [token, soundMuted]);

  // Universal cross-terminal realtime sync for Kitchen KDS
  useEffect(() => {
    const unsub = subscribeRealtimeEvent((event) => {
      if (event.type === 'ORDER_CREATED' && event.order) {
        setOrders((prev) => {
          if (prev.some((o) => o.id === event.order.id)) return prev;
          return [...prev, event.order];
        });

        if (!soundMuted) {
          soundManager.playKitchenChime();
        }
        toast.info(`🔔 New order #${event.order.orderNo || ''} for ${event.order.table?.tableNumber || 'Table'}`);
      } else if (event.type === 'ORDER_UPDATED' && event.order) {
        setOrders((prev) => {
          if (['SERVED', 'REJECTED', 'CANCELLED'].includes(event.order.status)) {
            return prev.filter((o) => o.id !== event.order.id);
          }
          const idx = prev.findIndex((o) => o.id === event.order.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = event.order;
            return next;
          }
          return prev;
        });
      }
    });

    return () => unsub();
  }, [soundMuted]);

  // ── 7. Advance Status: Start Prep (ACCEPTED/NEW -> PREPARING) → Ready (PREPARING -> READY) ──
  const handleAdvanceStatus = async (order: StaffOrder) => {
    if (!token) return;

    let nextStatus: string | null = null;
    if (order.status === 'NEW' || order.status === 'ACCEPTED') {
      nextStatus = 'PREPARING';
    } else if (order.status === 'PREPARING') {
      nextStatus = 'READY';
    } else if (order.status === 'READY') {
      nextStatus = 'SERVED';
    }

    if (!nextStatus) return;

    setProcessingOrderId(order.id);
    try {
      // Optimistic update
      if (nextStatus === 'SERVED') {
        setOrders((prev) => prev.filter((o) => o.id !== order.id));
        toast.success(`Order #${order.orderNo} marked as served`);
      } else {
        setOrders((prev) =>
          prev.map((o) => (o.id === order.id ? { ...o, status: nextStatus as any } : o))
        );
        toast.success(
          `Order #${order.orderNo} is now ${nextStatus === 'PREPARING' ? 'Cooking' : 'Ready!'}`
        );
      }

      await updateStaffOrderStatus(token, order.id, nextStatus);
    } catch {
      loadKitchenOrders();
      toast.error('Failed to update order status');
    } finally {
      setProcessingOrderId(null);
    }
  };

  // ── 8. Sort tickets OLDEST FIRST ──
  const sortedOrders = useMemo(() => {
    return [...orders].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }, [orders]);

  // Filtered tickets
  const filteredOrders = useMemo(() => {
    return sortedOrders.filter((order) => {
      if (filterMode === 'to-cook') return order.status === 'ACCEPTED' || order.status === 'NEW';
      if (filterMode === 'cooking') return order.status === 'PREPARING';
      if (filterMode === 'ready') return order.status === 'READY';
      return true;
    });
  }, [sortedOrders, filterMode]);

  // Filtered menu items for Sold Out search
  const filteredMenuItems = useMemo(() => {
    if (!menuSearch.trim()) return menuItems;
    const q = menuSearch.toLowerCase();
    return menuItems.filter(
      (item) => item.name.toLowerCase().includes(q) || item.category?.name.toLowerCase().includes(q)
    );
  }, [menuItems, menuSearch]);

  const soldOutCount = useMemo(() => {
    return menuItems.filter((i) => !i.isAvailable).length;
  }, [menuItems]);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col select-none overflow-x-hidden font-sans">
      {/* ── HIGH-CONTRAST TOP BAR (Wall-Tablet Ergonomics) ── */}
      <header className="h-18 sm:h-20 bg-slate-950 border-b-2 border-slate-800 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Back to Dashboard if non-kitchen staff */}
          {user?.role !== 'KITCHEN' && (
            <Button
              variant="outline"
              size="sm"
              asChild
              className="h-11 px-3 bg-slate-900 border-slate-700 text-slate-200 hover:text-white hover:bg-slate-800 font-bold text-xs"
            >
              <Link href="/dashboard/orders">
                <ArrowLeft className="w-4 h-4 mr-1" />
                <span className="hidden md:inline">Dashboard</span>
              </Link>
            </Button>
          )}

          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 flex items-center justify-center font-black text-black shadow-lg shadow-amber-500/20">
              <ChefHat className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white leading-none">
                  KITCHEN DISPLAY
                </h1>
                <Badge className="bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[10px] font-black uppercase tracking-wider hidden sm:inline-flex">
                  NO PRICES
                </Badge>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                {user?.restaurantName || 'Kitchen Terminal'} • Oldest orders first
              </p>
            </div>
          </div>
        </div>

        {/* ── Right Controls: Audio, Fullscreen, WakeLock, Sold Out, Connection ── */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Audio Chime Unlock Button if needed */}
          {!audioUnlocked && (
            <button
              onClick={handleUnlockAudio}
              className="hidden lg:flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-400 text-black font-black text-xs rounded-xl shadow-lg shadow-amber-500/30 animate-pulse transition"
              title="Click once to enable browser sound"
            >
              <Volume2 className="w-4 h-4" />
              <span>Enable Sound</span>
            </button>
          )}

          {/* Mute/Unmute Audio Toggle */}
          <button
            onClick={handleToggleSound}
            className={cn(
              'h-11 w-11 rounded-xl border-2 flex items-center justify-center transition active:scale-95',
              soundMuted
                ? 'bg-rose-950/60 border-rose-800 text-rose-400'
                : 'bg-slate-900 border-slate-700 text-slate-200 hover:text-white'
            )}
            title={soundMuted ? 'Unmute kitchen chime' : 'Mute kitchen chime'}
          >
            {soundMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          {/* Quick "Sold Out" (86) Drawer Button */}
          <button
            onClick={() => setIsSoldOutOpen(true)}
            className="h-11 px-3 sm:px-3.5 bg-slate-900 hover:bg-slate-800 border-2 border-slate-700 text-slate-200 hover:text-white rounded-xl transition flex items-center gap-2 font-bold text-xs active:scale-95"
            title="Mark menu items out of stock"
          >
            <Ban className="w-4 h-4 text-rose-400" />
            <span className="hidden sm:inline">Sold Out (86)</span>
            {soldOutCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] font-black">
                {soldOutCount}
              </span>
            )}
          </button>

          {/* Screen Wake-Lock Status Chip */}
          <div
            className={cn(
              'hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border-2',
              wakeLockActive
                ? 'bg-indigo-950/50 border-indigo-700/80 text-indigo-300'
                : 'bg-slate-900 border-slate-800 text-slate-500'
            )}
            title={
              wakeLockActive
                ? 'Screen Wake-Lock Active: Display will not sleep'
                : 'Screen Wake-Lock Unavailable'
            }
          >
            {wakeLockActive ? <Eye className="w-4 h-4 text-indigo-400" /> : <EyeOff className="w-4 h-4" />}
            <span className="hidden lg:inline">Screen Awake</span>
          </div>

          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            className="h-11 w-11 rounded-xl bg-slate-900 hover:bg-slate-800 border-2 border-slate-700 text-slate-200 hover:text-white flex items-center justify-center transition active:scale-95"
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </button>

          {/* Live Connection Indicator */}
          <div
            className={cn(
              'h-11 px-3 rounded-xl text-xs font-black border-2 flex items-center gap-1.5',
              isSocketConnected
                ? 'bg-emerald-950/60 border-emerald-700/80 text-emerald-300'
                : 'bg-rose-950/80 border-rose-700 text-rose-300 animate-pulse'
            )}
            title={isSocketConnected ? 'Real-time WebSocket Live' : 'Reconnecting... Polling fallback active'}
          >
            {isSocketConnected ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            <span className="hidden sm:inline">
              {isSocketConnected ? 'LIVE' : 'OFFLINE'}
            </span>
          </div>

          {/* Manual Refresh */}
          <button
            onClick={loadKitchenOrders}
            className="h-11 w-11 rounded-xl bg-slate-900 hover:bg-slate-800 border-2 border-slate-700 text-slate-200 hover:text-white flex items-center justify-center transition active:scale-95"
            title="Refresh tickets"
          >
            <RefreshCw className={cn('w-4 h-4', isDataLoading && 'animate-spin')} />
          </button>

          {/* Sign Out Button to switch accounts */}
          <button
            onClick={() => {
              logout();
            }}
            className="h-11 px-3 sm:px-3.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border-2 border-rose-800 text-rose-300 hover:text-white flex items-center gap-1.5 transition text-xs font-bold active:scale-95 shadow-sm"
            title="Sign out and switch accounts"
          >
            <LogOut className="w-4 h-4 text-rose-400" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* ── Offline Reconnection Banner ── */}
      {!isSocketConnected && (
        <div className="bg-rose-700 text-white px-4 py-2.5 text-xs sm:text-sm font-black flex items-center justify-between border-b-2 border-rose-900">
          <div className="flex items-center gap-2">
            <WifiOff className="w-5 h-5 animate-bounce shrink-0" />
            <span>SOCKET DISCONNECTED: Auto-reconnecting... Polling fallback running every 5 seconds.</span>
          </div>
          <span className="text-[11px] font-mono bg-rose-950 px-2.5 py-1 rounded-md">
            Live updates paused
          </span>
        </div>
      )}

      {/* ── Quick Filter Tabs (Wall-Friendly Hit Targets) ── */}
      <div className="bg-slate-950 border-b-2 border-slate-900 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 overflow-x-auto">
        <div className="flex items-center gap-2">
          {(
            [
              { id: 'all', label: 'All Orders', count: sortedOrders.length },
              {
                id: 'to-cook',
                label: 'To Cook',
                count: sortedOrders.filter((o) => o.status === 'ACCEPTED' || o.status === 'NEW').length,
              },
              {
                id: 'cooking',
                label: 'Cooking Now',
                count: sortedOrders.filter((o) => o.status === 'PREPARING').length,
              },
              {
                id: 'ready',
                label: 'Ready for Service',
                count: sortedOrders.filter((o) => o.status === 'READY').length,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterMode(tab.id)}
              className={cn(
                'px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition flex items-center gap-2 whitespace-nowrap active:scale-95',
                filterMode === tab.id
                  ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/25'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border-2 border-slate-800'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'px-2 py-0.5 rounded-full text-xs font-black',
                  filterMode === tab.id
                    ? 'bg-black text-amber-400'
                    : 'bg-slate-800 text-slate-400'
                )}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 font-mono hidden md:block">
          {sortedOrders.length} active tickets queued
        </div>
      </div>

      {/* ── MAIN KITCHEN TICKETS BOARD (Sorted Oldest First, 32px+ Text) ── */}
      <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
        {isDataLoading && orders.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 items-start">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-72 rounded-3xl border-3 border-slate-800 bg-slate-950 p-6 animate-pulse space-y-4"
              >
                <div className="flex justify-between items-center pb-4 border-b-2 border-slate-900">
                  <div className="h-8 w-24 bg-slate-900 rounded-xl" />
                  <div className="h-8 w-16 bg-slate-900 rounded-xl" />
                </div>
                <div className="space-y-3 py-2">
                  <div className="h-6 w-full bg-slate-900 rounded-lg" />
                  <div className="h-6 w-3/4 bg-slate-900 rounded-lg" />
                </div>
                <div className="h-16 w-full bg-slate-900 rounded-2xl mt-4" />
              </div>
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="h-[60vh] flex flex-col items-center justify-center text-slate-500 space-y-4">
            <div className="w-20 h-20 rounded-3xl bg-slate-900 border-2 border-slate-800 flex items-center justify-center text-slate-600">
              <CheckCircle2 className="w-10 h-10 text-emerald-500" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-2xl font-black text-white">Board Clear!</h3>
              <p className="text-sm text-slate-400 max-w-sm">
                No tickets currently waiting in this view. Incoming orders will chime and appear instantly.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 items-start">
            <AnimatePresence mode="popLayout">
              {filteredOrders.map((order, orderIdx) => {
                const { timeStr, mins, urgency } = formatElapsed(order.createdAt, nowTs);
                const isUrgent = urgency === 'red';
                const isWarning = urgency === 'amber';
                const isBusy = processingOrderId === order.id;

                const tableText = order.table?.tableNumber || `Table ${order.tableId}`;
                const isReady = order.status === 'READY';
                const isPreparing = order.status === 'PREPARING';
                const isNewOrAccepted = order.status === 'NEW' || order.status === 'ACCEPTED';

                return (
                  <motion.div
                    key={order.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className={cn(
                      'rounded-3xl border-3 flex flex-col justify-between p-5 sm:p-6 shadow-2xl transition-all',
                      isUrgent
                        ? 'bg-rose-950/40 border-rose-600 ring-2 ring-rose-500/50'
                        : isWarning
                        ? 'bg-amber-950/20 border-amber-500'
                        : isReady
                        ? 'bg-emerald-950/20 border-emerald-500/80'
                        : isPreparing
                        ? 'bg-slate-950 border-amber-500/70'
                        : 'bg-slate-950 border-slate-800'
                    )}
                  >
                    <div className="space-y-5">
                      {/* ── Big Header: Table & Order Number (32px+) & Live Urgency Timer ── */}
                      <div className="flex items-start justify-between pb-4 border-b-2 border-slate-800/80 gap-2">
                        <div>
                          {/* Table Number: 32px+ High-Contrast */}
                          <div className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-none uppercase">
                            {tableText}
                          </div>
                          {/* Order Number: 32px+ Font */}
                          <div className="text-2xl sm:text-3xl font-mono font-black text-amber-400 mt-1">
                            #{order.orderNo}
                          </div>
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mt-0.5 block">
                            TICKET {orderIdx + 1} OF {filteredOrders.length}
                          </span>
                          {(order.customerName || order.customerPhone) && (
                            <div className="flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-xs">
                              <span className="font-bold text-amber-300">👤 {order.customerName || 'Guest'}</span>
                              {order.customerPhone && (
                                <span className="text-slate-400 font-mono text-[11px]">({order.customerPhone})</span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Live Timer Pill */}
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <div
                            className={cn(
                              'flex items-center gap-1.5 font-mono font-black text-lg sm:text-xl px-3 py-1.5 rounded-2xl shadow-md',
                              isUrgent
                                ? 'bg-rose-600 text-white animate-pulse'
                                : isWarning
                                ? 'bg-amber-500 text-black'
                                : 'bg-slate-900 text-slate-200 border border-slate-800'
                            )}
                          >
                            <Clock className="w-4 h-4 shrink-0" />
                            <span>{timeStr}</span>
                          </div>
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                            {order.status}
                          </span>
                        </div>
                      </div>

                      {/* ── Dish Items: Large Quantity & Name (High Contrast) ── */}
                      <div className="space-y-4">
                        {order.items.map((it) => (
                          <div key={it.id} className="space-y-1.5">
                            <div className="flex items-start gap-3">
                              {/* Large Quantity Badge */}
                              <span className="text-2xl sm:text-3xl font-black text-amber-400 bg-amber-500/15 border-2 border-amber-500/40 px-3 py-0.5 rounded-xl shrink-0">
                                {it.quantity}×
                              </span>

                              {/* Large Dish Name */}
                              <span className="text-xl sm:text-2xl font-black text-white leading-tight break-words flex-1">
                                {it.name}
                              </span>
                            </div>

                            {/* Item Preparation Notes (Highlighted Amber Box) */}
                            {it.notes && (
                              <div className="ml-12 sm:ml-14 bg-amber-500/20 border-2 border-amber-500/50 rounded-xl p-2.5 text-xs sm:text-sm font-black text-amber-300 flex items-start gap-2 shadow-sm">
                                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                                <div>
                                  <span className="uppercase tracking-wider text-[10px] text-amber-400 block font-bold">
                                    CHEF NOTE:
                                  </span>
                                  <span>{it.notes}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Customer Order Note (Highlighted Box) */}
                      {order.customerNote && (
                        <div className="bg-slate-900 border-2 border-slate-800 rounded-2xl p-3.5 text-xs sm:text-sm text-slate-200">
                          <strong className="text-amber-400 uppercase tracking-wider text-[10px] block mb-1">
                            TABLE NOTE:
                          </strong>
                          <span className="italic font-medium">"{order.customerNote}"</span>
                        </div>
                      )}
                    </div>

                    {/* ── ONE GIANT BUTTON PER TICKET (At least 64px high) ── */}
                    <div className="pt-5 mt-5 border-t-2 border-slate-850">
                      {isNewOrAccepted && (
                        <button
                          onClick={() => handleAdvanceStatus(order)}
                          disabled={isBusy}
                          className="w-full h-16 min-h-[64px] bg-amber-600 hover:bg-amber-500 active:scale-97 text-white font-black text-lg sm:text-xl rounded-2xl shadow-xl shadow-amber-600/30 flex items-center justify-center gap-2.5 transition"
                        >
                          {isBusy ? (
                            <RefreshCw className="w-6 h-6 animate-spin" />
                          ) : (
                            <>
                              <Play className="w-6 h-6 fill-current" />
                              <span>START COOKING</span>
                            </>
                          )}
                        </button>
                      )}

                      {isPreparing && (
                        <button
                          onClick={() => handleAdvanceStatus(order)}
                          disabled={isBusy}
                          className="w-full h-16 min-h-[64px] bg-emerald-600 hover:bg-emerald-500 active:scale-97 text-white font-black text-lg sm:text-xl rounded-2xl shadow-xl shadow-emerald-600/30 flex items-center justify-center gap-2.5 transition"
                        >
                          {isBusy ? (
                            <RefreshCw className="w-6 h-6 animate-spin" />
                          ) : (
                            <>
                              <CheckCircle2 className="w-7 h-7" />
                              <span>FOOD IS READY!</span>
                            </>
                          )}
                        </button>
                      )}

                      {isReady && (
                        <div className="space-y-2">
                          <div className="h-14 rounded-2xl bg-emerald-950/50 border-2 border-emerald-600/70 flex items-center justify-center text-emerald-400 text-sm font-black gap-2">
                            <Check className="w-5 h-5" />
                            <span>READY · WAITING FOR WAITER</span>
                          </div>
                          <button
                            onClick={() => handleAdvanceStatus(order)}
                            disabled={isBusy}
                            className="w-full h-10 bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs rounded-xl border border-slate-800 transition"
                          >
                            Mark Picked Up / Clear
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </main>

      {/* ── QUICK "SOLD OUT" (86) DIALOG ── */}
      <Dialog open={isSoldOutOpen} onOpenChange={setIsSoldOutOpen}>
        <DialogContent className="sm:max-w-md bg-slate-950 border-2 border-slate-800 text-white max-h-[85vh] flex flex-col p-0 overflow-hidden">
          <DialogHeader className="p-4 sm:p-5 border-b border-slate-800">
            <DialogTitle className="flex items-center gap-2 text-lg font-black text-white">
              <Ban className="w-5 h-5 text-rose-500" />
              Quick 86 / Sold Out Toggle
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Immediately disable menu dishes when the kitchen runs out of ingredients.
            </DialogDescription>
          </DialogHeader>

          {/* Search Box */}
          <div className="p-4 border-b border-slate-850">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <Input
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search dish to mark sold out..."
                className="pl-9 bg-slate-900 border-slate-800 text-white placeholder-slate-500 text-xs h-10"
              />
            </div>
          </div>

          {/* Dishes List with Switches */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[50vh]">
            {filteredMenuItems.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500">
                No menu items found.
              </div>
            ) : (
              filteredMenuItems.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    'p-3 rounded-2xl border flex items-center justify-between gap-3 transition',
                    item.isAvailable
                      ? 'bg-slate-900/60 border-slate-800'
                      : 'bg-rose-950/30 border-rose-900/60'
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-white truncate">{item.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {item.isAvailable ? (
                        <span className="text-emerald-400 font-semibold">Available</span>
                      ) : (
                        <span className="text-rose-400 font-semibold">Sold Out (86)</span>
                      )}
                      {item.category?.name ? ` • ${item.category.name}` : ''}
                    </p>
                  </div>

                  <Switch
                    checked={item.isAvailable}
                    disabled={togglingItemId === item.id}
                    onCheckedChange={() => handleToggleItemAvail(item)}
                    className="scale-90"
                  />
                </div>
              ))
            )}
          </div>

          <div className="p-4 border-t border-slate-850 flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsSoldOutOpen(false)}
              className="bg-slate-900 border-slate-700 text-white font-bold"
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function KitchenPage() {
  return (
    <AuthProvider>
      <KitchenDisplayContent />
    </AuthProvider>
  );
}
