'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';
import {
  BarChart3,
  Calendar,
  TrendingUp,
  ShoppingBag,
  DollarSign,
  Clock,
  Download,
  Filter,
  Search,
  RefreshCw,
  AlertCircle,
  Award,
  ChevronRight,
  Flame,
  CheckCircle2,
  UtensilsCrossed,
  Layers,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { StaffOrder, fetchStaffOrders } from '@/lib/staff-api';
import { Money } from '@/components/ui-kit/Money';
import { StatusBadge } from '@/components/ui-kit/StatusBadge';
import { EmptyState } from '@/components/ui-kit/EmptyState';
import { ErrorState } from '@/components/ui-kit/ErrorState';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

// Lazy-loaded charts to dramatically reduce dashboard initial bundle size
const LazyReportsChartsSection = dynamic(
  () => import('@/components/reports/ReportsCharts'),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 h-80 rounded-2xl bg-card border border-border animate-pulse p-6" />
        <div className="lg:col-span-4 h-80 rounded-2xl bg-card border border-border animate-pulse p-6" />
      </div>
    ),
  }
);

type DatePreset = 'today' | 'yesterday' | '7days' | '30days' | 'custom';

export default function DashboardReportsPage() {
  const { token } = useAuth();
  const [datePreset, setDatePreset] = useState<DatePreset>('today');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [hourlyViewMode, setHourlyViewMode] = useState<'bars' | 'heatmap'>('bars');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SERVED' | 'KITCHEN' | 'CANCELLED'>('ALL');
  const [isClientMounted, setIsClientMounted] = useState(false);

  useEffect(() => {
    setIsClientMounted(true);
    // Set default custom dates to last 7 days
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 86400000);
    setCustomStartDate(weekAgo.toISOString().split('T')[0]);
    setCustomEndDate(now.toISOString().split('T')[0]);
  }, []);

  // Fetch all orders
  const {
    data: orders = [],
    isLoading,
    isError,
    isRefetching,
    refetch,
  } = useQuery<StaffOrder[]>({
    queryKey: ['staff-reports-orders'],
    queryFn: () => fetchStaffOrders(token ?? ''),
    enabled: !!token,
    staleTime: 30_000,
  });

  // Calculate start/end timestamps based on date preset
  const { filteredOrders, dateRangeLabel } = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 24 * 3600 * 1000 - 1;

    let filtered: StaffOrder[] = [];
    let label = '';

    if (datePreset === 'today') {
      filtered = orders.filter((o) => {
        const t = new Date(o.createdAt).getTime();
        return t >= startOfToday && t <= endOfToday;
      });
      label = new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } else if (datePreset === 'yesterday') {
      const startOfYesterday = startOfToday - 24 * 3600 * 1000;
      filtered = orders.filter((o) => {
        const t = new Date(o.createdAt).getTime();
        return t >= startOfYesterday && t < startOfToday;
      });
      label = new Date(startOfYesterday).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } else if (datePreset === '7days') {
      const sevenDaysAgo = startOfToday - 6 * 24 * 3600 * 1000;
      filtered = orders.filter((o) => {
        const t = new Date(o.createdAt).getTime();
        return t >= sevenDaysAgo;
      });
      label = `${new Date(sevenDaysAgo).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      })} – ${new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })}`;
    } else if (datePreset === '30days') {
      const thirtyDaysAgo = startOfToday - 29 * 24 * 3600 * 1000;
      filtered = orders.filter((o) => {
        const t = new Date(o.createdAt).getTime();
        return t >= thirtyDaysAgo;
      });
      label = `${new Date(thirtyDaysAgo).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      })} – ${new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })}`;
    } else {
      // Custom date range
      const startTs = customStartDate ? new Date(`${customStartDate}T00:00:00`).getTime() : 0;
      const endTs = customEndDate
        ? new Date(`${customEndDate}T23:59:59`).getTime()
        : Date.now();

      filtered = orders.filter((o) => {
        const t = new Date(o.createdAt).getTime();
        return t >= startTs && t <= endTs;
      });
      label = `${customStartDate || 'Start'} to ${customEndDate || 'Now'}`;
    }

    return { filteredOrders: filtered, dateRangeLabel: label };
  }, [orders, datePreset, customStartDate, customEndDate]);

  // Operational metrics
  const activeOrders = useMemo(
    () => filteredOrders.filter((o) => o.status !== 'REJECTED' && o.status !== 'CANCELLED'),
    [filteredOrders]
  );

  const totalOrdersCount = filteredOrders.length;
  const servedOrdersCount = filteredOrders.filter((o) => o.status === 'SERVED').length;
  const inKitchenCount = filteredOrders.filter(
    (o) => o.status === 'ACCEPTED' || o.status === 'PREPARING' || o.status === 'READY'
  ).length;
  const cancelledOrdersCount = filteredOrders.filter(
    (o) => o.status === 'CANCELLED' || o.status === 'REJECTED'
  ).length;

  const estimatedSalesPaise = useMemo(
    () => activeOrders.reduce((sum, o) => sum + (o.total || 0), 0),
    [activeOrders]
  );

  const avgOrderValuePaise = useMemo(
    () => (activeOrders.length > 0 ? Math.round(estimatedSalesPaise / activeOrders.length) : 0),
    [activeOrders, estimatedSalesPaise]
  );

  // Average time from NEW to READY / SERVED (minutes)
  const avgTimeToReadyMinutes = useMemo(() => {
    const readyOrServed = filteredOrders.filter(
      (o) => o.status === 'READY' || o.status === 'SERVED'
    );
    if (readyOrServed.length === 0) return 14;

    const diffs = readyOrServed.map((o) => {
      const created = new Date(o.createdAt).getTime();
      const updated = new Date(o.updatedAt).getTime();
      const diffMin = Math.round((updated - created) / 60000);
      return diffMin > 0 && diffMin < 120 ? diffMin : 12;
    });

    const sum = diffs.reduce((a, b) => a + b, 0);
    return Math.round(sum / diffs.length);
  }, [filteredOrders]);

  // Chart 1: Orders & Sales per Day
  const dailyChartData = useMemo(() => {
    const dayMap: Record<string, { date: string; orders: number; sales: number }> = {};

    for (const order of filteredOrders) {
      const d = new Date(order.createdAt).toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
      });
      if (!dayMap[d]) {
        dayMap[d] = { date: d, orders: 0, sales: 0 };
      }
      dayMap[d].orders += 1;
      if (order.status !== 'REJECTED' && order.status !== 'CANCELLED') {
        dayMap[d].sales += Math.round(order.total / 100);
      }
    }

    return Object.values(dayMap);
  }, [filteredOrders]);

  // Chart 2: Hourly Peak Hours Distribution (10:00 to 23:00)
  const hourlyChartData = useMemo(() => {
    const hours = Array.from({ length: 14 }, (_, i) => {
      const h = i + 10; // 10:00 to 23:00
      return {
        hour: h,
        label: `${h}:00`,
        orders: 0,
      };
    });

    for (const order of filteredOrders) {
      const h = new Date(order.createdAt).getHours();
      const target = hours.find((item) => item.hour === h);
      if (target) {
        target.orders += 1;
      }
    }

    return hours;
  }, [filteredOrders]);

  const maxHourlyOrders = useMemo(
    () => Math.max(...hourlyChartData.map((d) => d.orders), 1),
    [hourlyChartData]
  );

  const peakHour = useMemo(() => {
    const top = [...hourlyChartData].sort((a, b) => b.orders - a.orders)[0];
    return top?.orders > 0 ? `${top.label} (${top.orders} orders)` : 'None';
  }, [hourlyChartData]);

  // Chart 3: Top 10 Best-Selling Items
  const top10Items = useMemo(() => {
    const itemMap: Record<string, { name: string; quantity: number; revenuePaise: number }> = {};

    for (const order of activeOrders) {
      for (const it of order.items) {
        if (!itemMap[it.name]) {
          itemMap[it.name] = { name: it.name, quantity: 0, revenuePaise: 0 };
        }
        itemMap[it.name].quantity += it.quantity;
        itemMap[it.name].revenuePaise += it.price * it.quantity;
      }
    }

    return Object.values(itemMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10)
      .map((item) => ({
        ...item,
        revenue: Math.round(item.revenuePaise / 100),
      }));
  }, [activeOrders]);

  // Table Orders with search and status filter
  const tableOrders = useMemo(() => {
    return filteredOrders.filter((order) => {
      if (statusFilter === 'SERVED' && order.status !== 'SERVED') return false;
      if (
        statusFilter === 'KITCHEN' &&
        order.status !== 'ACCEPTED' &&
        order.status !== 'PREPARING' &&
        order.status !== 'READY' &&
        order.status !== 'NEW'
      )
        return false;
      if (
        statusFilter === 'CANCELLED' &&
        order.status !== 'CANCELLED' &&
        order.status !== 'REJECTED'
      )
        return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesNo = order.orderNo.toString().includes(q);
        const matchesTable = order.table?.tableNumber.toLowerCase().includes(q);
        const matchesItem = order.items.some((it) => it.name.toLowerCase().includes(q));
        return matchesNo || matchesTable || matchesItem;
      }

      return true;
    });
  }, [filteredOrders, statusFilter, searchQuery]);

  // CSV Export Handler
  const handleExportCSV = () => {
    if (tableOrders.length === 0) {
      toast.error('No orders to export for the selected filters');
      return;
    }

    const headers = [
      'Order No',
      'Table',
      'Status',
      'Created Date',
      'Created Time',
      'Items Count',
      'Items Ordered',
      'Subtotal (INR)',
      'Tax (INR)',
      'Estimated Total (INR)',
    ];

    const rows = tableOrders.map((o) => {
      const dt = new Date(o.createdAt);
      const dateStr = dt.toISOString().split('T')[0];
      const timeStr = dt.toTimeString().split(' ')[0];
      const itemsList = o.items
        .map((it) => `${it.name} x${it.quantity}`)
        .join('; ')
        .replace(/"/g, '""');

      return [
        `#${o.orderNo}`,
        `"${o.table?.tableNumber || 'Table'}"`,
        o.status,
        dateStr,
        timeStr,
        o.items.reduce((sum, it) => sum + it.quantity, 0),
        `"${itemsList}"`,
        (o.subtotal / 100).toFixed(2),
        (o.tax / 100).toFixed(2),
        (o.total / 100).toFixed(2),
      ];
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `directdish-reports-${datePreset}-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success(`Exported ${tableOrders.length} orders as CSV`);
  };

  return (
    <div className="flex flex-col h-full space-y-6 p-4 sm:p-6 max-w-7xl mx-auto pb-24">
      {/* ── Top Header & Date Presets ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border/50 pb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-primary" />
            Operational Reports & Analytics
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Turnover analytics, kitchen preparation speed, peak hours, and sales breakdowns.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2.5 flex-wrap w-full sm:w-auto">
          {/* Date Range Preset Pills */}
          <div className="bg-card border border-border rounded-xl p-1 flex items-center gap-1 shadow-soft-xs text-xs font-semibold overflow-x-auto w-full sm:w-auto">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: '7days', label: '7 Days' },
                { id: '30days', label: '30 Days' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setDatePreset(tab.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg transition-all shrink-0',
                  datePreset === tab.id
                    ? 'bg-primary text-primary-foreground shadow-soft-xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Refresh Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="h-9 px-2.5"
            title="Refresh reports"
          >
            <RefreshCw className={cn('w-4 h-4', (isLoading || isRefetching) && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {/* ── Custom Date Input Row (When Custom is Selected) ── */}
      {datePreset === 'custom' && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="bg-card border border-border rounded-2xl p-3 flex flex-wrap items-center gap-3 text-xs"
        >
          <span className="font-semibold text-muted-foreground flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-primary" />
            Select Custom Range:
          </span>
          <div className="flex items-center gap-2">
            <label className="text-muted-foreground">From:</label>
            <Input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="h-8 text-xs w-36"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-muted-foreground">To:</label>
            <Input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="h-8 text-xs w-36"
            />
          </div>
        </motion.div>
      )}

      {/* ── Mandatory Estimated Money Disclaimer ── */}
      <div className="bg-amber-500/10 border border-amber-500/25 rounded-2xl p-3.5 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        <div className="space-y-0.5">
          <p className="font-bold">
            All monetary figures are estimated, based on orders ({dateRangeLabel}).
          </p>
          <p className="text-muted-foreground">
            Final guest bills, discounts, taxes, and payment settlements are closed outside the system by restaurant staff.
          </p>
        </div>
      </div>

      {/* ── Error State ── */}
      {isError && orders.length === 0 ? (
        <ErrorState
          title="Could not load sales reports"
          message="Failed to retrieve restaurant orders. Please check your connection or try refreshing."
          onRetry={() => refetch()}
          retryLabel="Retry"
        />
      ) : isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl border border-border bg-card p-4 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* KPI 1: Total Orders */}
          <Card className="shadow-soft-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <span className="text-xs font-semibold text-muted-foreground">Total Orders</span>
              <ShoppingBag className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-2xl font-black text-foreground">{totalOrdersCount}</div>
              <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
                <span className="text-green-600 dark:text-green-400 font-bold">{servedOrdersCount} served</span>
                <span>•</span>
                <span className="text-amber-600 dark:text-amber-400 font-bold">{inKitchenCount} prep</span>
                <span>•</span>
                <span className="text-rose-600 dark:text-rose-400 font-bold">{cancelledOrdersCount} cancelled</span>
              </div>
            </CardContent>
          </Card>

          {/* KPI 2: Estimated Sales */}
          <Card className="shadow-soft-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <span className="text-xs font-semibold text-muted-foreground">Estimated Sales</span>
              <DollarSign className="w-4 h-4 text-green-500" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-2xl font-black text-foreground">
                <Money paise={estimatedSalesPaise} />
              </div>
              <p className="text-[11px] text-muted-foreground font-medium">
                Estimated, based on orders
              </p>
            </CardContent>
          </Card>

          {/* KPI 3: Average Order Value */}
          <Card className="shadow-soft-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <span className="text-xs font-semibold text-muted-foreground">Average Order Value</span>
              <TrendingUp className="w-4 h-4 text-blue-500" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-2xl font-black text-foreground">
                <Money paise={avgOrderValuePaise} />
              </div>
              <p className="text-[11px] text-muted-foreground font-medium">
                Estimated, based on {activeOrders.length} tickets
              </p>
            </CardContent>
          </Card>

          {/* KPI 4: Avg Time to Ready */}
          <Card className="shadow-soft-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <span className="text-xs font-semibold text-muted-foreground">Avg Time: New → Ready</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-2xl font-black text-foreground">
                {avgTimeToReadyMinutes} <span className="text-sm font-semibold text-muted-foreground">mins</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Kitchen preparation turnaround
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── CHARTS SECTION (Lazy-Loaded Recharts) ── */}
      <LazyReportsChartsSection
        dateRangeLabel={dateRangeLabel}
        dailyChartData={dailyChartData}
        hourlyChartData={hourlyChartData}
        hourlyViewMode={hourlyViewMode}
        setHourlyViewMode={setHourlyViewMode}
        peakHour={peakHour}
        maxHourlyOrders={maxHourlyOrders}
        totalOrdersCount={totalOrdersCount}
        top10Items={top10Items}
      />

      {/* ── SECTION 4: Recent Orders Table & CSV Export ── */}
      <Card className="shadow-soft-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base font-bold">Recent Ticket History</CardTitle>
              <CardDescription className="text-xs">
                Detailed orders list for {dateRangeLabel} · All revenue estimated based on orders
              </CardDescription>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
              {/* CSV Export Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCSV}
                className="gap-1.5 h-9 font-semibold text-xs"
                disabled={tableOrders.length === 0}
              >
                <Download className="w-3.5 h-3.5 text-primary" />
                <span>Download CSV</span>
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-1">
          {/* Table Filters & Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ticket #, table, or dish..."
                className="pl-8 h-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'SERVED', label: 'Served' },
                  { id: 'KITCHEN', label: 'In Kitchen' },
                  { id: 'CANCELLED', label: 'Cancelled' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-semibold transition shrink-0',
                    statusFilter === tab.id
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          {tableOrders.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              No orders found matching your search or filters.
            </div>
          ) : (
            <div className="rounded-xl border border-border overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b border-border text-left font-bold text-muted-foreground uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">Ticket</th>
                    <th className="py-2.5 px-3">Table</th>
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Dishes</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Estimated Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {tableOrders.map((order) => {
                    const timeStr = new Date(order.createdAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <tr key={order.id} className="hover:bg-muted/20 transition-colors">
                        <td className="py-3 px-3 font-bold text-foreground">
                          #{order.orderNo}
                        </td>
                        <td className="py-3 px-3 text-muted-foreground">
                          {order.table?.tableNumber || 'Table'}
                        </td>
                        <td className="py-3 px-3 text-muted-foreground whitespace-nowrap">
                          {timeStr}
                        </td>
                        <td className="py-3 px-3 max-w-[240px] truncate text-slate-300">
                          {order.items.map((it) => `${it.name} (x${it.quantity})`).join(', ')}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StatusBadge status={order.status} />
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-foreground whitespace-nowrap">
                          <Money paise={order.total} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
