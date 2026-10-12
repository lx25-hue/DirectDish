'use client';

import React from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from 'recharts';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Flame, Award, UtensilsCrossed, LayoutGrid, BarChart3, ChefHat, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

export function CustomChartTooltip({
  active,
  payload,
  label,
  valuePrefix = '',
  valueSuffix = '',
  isCurrency = false,
}: any) {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-xl border border-border/80 bg-slate-950 p-2.5 text-xs shadow-xl text-slate-100 space-y-1">
        <p className="font-semibold text-slate-400">{label}</p>
        {payload.map((entry: any, index: number) => (
          <div key={`item-${index}`} className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: entry.color || entry.fill }}
            />
            <span className="text-slate-300 font-medium">{entry.name}:</span>
            <span className="font-bold text-white">
              {isCurrency ? `₹${Number(entry.value).toLocaleString('en-IN')}` : `${valuePrefix}${entry.value}${valueSuffix}`}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
}

interface ReportsChartsSectionProps {
  dateRangeLabel: string;
  dailyChartData: Array<{ date: string; orders: number; sales: number }>;
  hourlyChartData: Array<{ hour: number; label: string; orders: number }>;
  hourlyViewMode: 'bars' | 'heatmap';
  setHourlyViewMode: (mode: 'bars' | 'heatmap') => void;
  peakHour: string;
  maxHourlyOrders: number;
  totalOrdersCount: number;
  top10Items: Array<{
    name: string;
    quantity: number;
    revenuePaise: number;
    ordersCount?: number;
    revenue?: number;
  }>;
}

export default function ReportsChartsSection({
  dateRangeLabel,
  dailyChartData,
  hourlyChartData,
  hourlyViewMode,
  setHourlyViewMode,
  peakHour,
  maxHourlyOrders,
  totalOrdersCount,
  top10Items,
}: ReportsChartsSectionProps) {
  const [dishesViewMode, setDishesViewMode] = React.useState<'leaderboard' | 'chart'>('leaderboard');

  const totalPortionsSold = React.useMemo(
    () => top10Items.reduce((sum, it) => sum + it.quantity, 0),
    [top10Items]
  );
  const maxPortions = React.useMemo(
    () => (top10Items.length > 0 ? top10Items[0].quantity : 1),
    [top10Items]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chart 1: Orders & Sales Trend (Col 8) */}
        <Card className="lg:col-span-8 shadow-soft-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <CardTitle className="text-base font-bold">Orders & Revenue Trend</CardTitle>
                <CardDescription className="text-xs">
                  Timeline ({dateRangeLabel}) · Estimated, based on orders
                </CardDescription>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary" /> Orders
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Sales (₹)
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {dailyChartData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-muted-foreground">
                No order trends recorded for this range
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ea580c" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#ea580c" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#888888' }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#888888' }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#888888' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Area
                      yAxisId="right"
                      type="monotone"
                      dataKey="sales"
                      name="Sales (₹)"
                      stroke="#10b981"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorSales)"
                    />
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="orders"
                      name="Orders"
                      stroke="#ea580c"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorOrders)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Chart 2: Peak Hours Distribution & Heatmap (Col 4) */}
        <Card className="lg:col-span-4 shadow-soft-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-500" />
                  Peak Service Hours
                </CardTitle>
                <CardDescription className="text-xs">
                  Peak: {peakHour}
                </CardDescription>
              </div>

              {/* Toggle Bars vs Heatmap */}
              <div className="flex items-center border border-border rounded-lg p-0.5 text-[11px]">
                <button
                  onClick={() => setHourlyViewMode('bars')}
                  aria-label="View hourly distribution as bars"
                  className={cn(
                    'px-2 py-0.5 rounded-md transition font-semibold',
                    hourlyViewMode === 'bars' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                  )}
                >
                  Bars
                </button>
                <button
                  onClick={() => setHourlyViewMode('heatmap')}
                  aria-label="View hourly distribution as heatmap"
                  className={cn(
                    'px-2 py-0.5 rounded-md transition font-semibold',
                    hourlyViewMode === 'heatmap' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                  )}
                >
                  Heatmap
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {totalOrdersCount === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-muted-foreground">
                No orders recorded for this range
              </div>
            ) : hourlyViewMode === 'bars' ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyChartData} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#888888' }} axisLine={false} tickLine={false} interval={1} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#888888' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomChartTooltip valueSuffix=" orders" />} />
                    <Bar dataKey="orders" name="Orders" radius={[4, 4, 0, 0]}>
                      {hourlyChartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.orders === maxHourlyOrders && entry.orders > 0 ? '#ea580c' : '#64748b'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              /* Heatmap Visual Tiles */
              <div className="h-64 flex flex-col justify-between py-2">
                <p className="text-[11px] text-muted-foreground">
                  Order traffic density across service hours (10:00 to 23:00):
                </p>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {hourlyChartData.map((item) => {
                    const ratio = item.orders / maxHourlyOrders;
                    return (
                      <div
                        key={item.hour}
                        className={cn(
                          'rounded-xl p-2 border flex flex-col items-center justify-center transition-all',
                          item.orders === 0
                            ? 'bg-muted/30 border-border/40 text-muted-foreground'
                            : ratio > 0.7
                            ? 'bg-orange-600 text-white border-orange-500 shadow-soft-xs font-bold'
                            : ratio > 0.4
                            ? 'bg-amber-500/20 text-amber-500 border-amber-500/40 font-semibold'
                            : 'bg-muted/70 text-foreground border-border'
                        )}
                        title={`${item.label}: ${item.orders} orders`}
                      >
                        <span className="text-[10px] font-mono">{item.label}</span>
                        <span className="text-xs font-bold mt-0.5">{item.orders}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-2 border-t border-border/50">
                  <span>Low traffic</span>
                  <div className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded bg-muted border border-border" />
                    <span className="w-2.5 h-2.5 rounded bg-amber-500/30" />
                    <span className="w-2.5 h-2.5 rounded bg-orange-600" />
                  </div>
                  <span>Peak rush</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Section: Top-Selling Recipes & Dishes (Visual Leaderboard & Bar Chart) ── */}
      <Card className="shadow-soft-xs border border-border">
        <CardHeader className="pb-3 border-b border-border/50">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-500">
                  <UtensilsCrossed className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                    Top-Selling Recipes & Dishes
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Popularity ranking, order count, portions prepared, and revenue generated ({dateRangeLabel})
                  </CardDescription>
                </div>
              </div>
            </div>

            {/* View Mode Toggle: Leaderboard vs Comparison Chart */}
            <div className="flex items-center border border-border rounded-xl p-1 bg-muted/40 text-xs font-semibold">
              <button
                onClick={() => setDishesViewMode('leaderboard')}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all',
                  dishesViewMode === 'leaderboard'
                    ? 'bg-primary text-primary-foreground shadow-soft-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Visual Leaderboard</span>
              </button>
              <button
                onClick={() => setDishesViewMode('chart')}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all',
                  dishesViewMode === 'chart'
                    ? 'bg-primary text-primary-foreground shadow-soft-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Bar Chart</span>
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5">
          {top10Items.length === 0 ? (
            <div className="h-44 flex flex-col items-center justify-center text-xs text-muted-foreground space-y-1">
              <UtensilsCrossed className="w-8 h-8 text-muted-foreground/40 mb-1" />
              <p className="font-semibold">No recipe order data available for this range</p>
              <p>Dishes ordered by guests will appear here with analytics.</p>
            </div>
          ) : dishesViewMode === 'leaderboard' ? (
            <div className="space-y-6">
              {/* Top 3 Spotlight Podium Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {top10Items.slice(0, 3).map((dish, idx) => {
                  const isFirst = idx === 0;
                  const isSecond = idx === 1;

                  return (
                    <div
                      key={dish.name}
                      className={cn(
                        'relative rounded-2xl p-4 border transition-all shadow-soft-xs flex flex-col justify-between overflow-hidden',
                        isFirst
                          ? 'border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-card to-card'
                          : isSecond
                          ? 'border-slate-400/30 bg-gradient-to-b from-slate-400/10 via-card to-card'
                          : 'border-amber-700/30 bg-gradient-to-b from-amber-800/10 via-card to-card'
                      )}
                    >
                      {/* Top Rank Badge */}
                      <div className="flex items-center justify-between mb-3">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black tracking-wide uppercase',
                            isFirst
                              ? 'bg-amber-500/20 text-amber-500 border border-amber-500/30'
                              : isSecond
                              ? 'bg-slate-400/20 text-slate-300 border border-slate-400/30'
                              : 'bg-amber-800/20 text-amber-600 dark:text-amber-400 border border-amber-700/30'
                          )}
                        >
                          <span>{isFirst ? '🥇 #1 Top Seller' : isSecond ? '🥈 #2 Runner Up' : '🥉 #3 Seller'}</span>
                        </span>

                        <span className="text-xs font-bold text-muted-foreground">
                          {totalPortionsSold > 0 ? Math.round((dish.quantity / totalPortionsSold) * 100) : 0}% share
                        </span>
                      </div>

                      {/* Recipe Name */}
                      <div className="mb-4">
                        <h4 className="text-base font-bold text-foreground leading-snug line-clamp-2">
                          {dish.name}
                        </h4>
                      </div>

                      {/* Metrics Grid */}
                      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border/50 text-center">
                        <div className="bg-muted/40 rounded-xl p-2">
                          <p className="text-[10px] uppercase font-bold text-muted-foreground">Orders</p>
                          <p className="text-sm font-black text-foreground mt-0.5">{dish.ordersCount || dish.quantity}</p>
                        </div>
                        <div className="bg-muted/40 rounded-xl p-2">
                          <p className="text-[10px] uppercase font-bold text-muted-foreground">Portions</p>
                          <p className="text-sm font-black text-foreground mt-0.5">{dish.quantity}</p>
                        </div>
                        <div className="bg-muted/40 rounded-xl p-2">
                          <p className="text-[10px] uppercase font-bold text-muted-foreground">Revenue</p>
                          <p className="text-sm font-black text-emerald-500 mt-0.5">₹{dish.revenue?.toLocaleString('en-IN')}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Full Detailed Ranked Visual List */}
              <div className="rounded-2xl border border-border bg-card overflow-hidden">
                <div className="px-4 py-3 bg-muted/40 border-b border-border/60 flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  <span>Recipe / Dish Name & Popularity</span>
                  <div className="flex items-center gap-8 pr-2">
                    <span className="hidden sm:inline">Orders</span>
                    <span className="hidden sm:inline">Portions</span>
                    <span>Revenue</span>
                  </div>
                </div>

                <div className="divide-y divide-border/60">
                  {top10Items.map((dish, index) => {
                    const ratio = maxPortions > 0 ? Math.round((dish.quantity / maxPortions) * 100) : 0;
                    const share = totalPortionsSold > 0 ? Math.round((dish.quantity / totalPortionsSold) * 100) : 0;

                    return (
                      <div
                        key={dish.name}
                        className="p-4 hover:bg-muted/20 transition-colors flex flex-col gap-2.5"
                      >
                        <div className="flex items-center justify-between gap-4">
                          {/* Left: Rank & Dish Name */}
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={cn(
                                'w-7 h-7 rounded-lg shrink-0 flex items-center justify-center font-black text-xs',
                                index === 0
                                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                                  : index === 1
                                  ? 'bg-slate-300 text-slate-900 shadow-sm'
                                  : index === 2
                                  ? 'bg-amber-700 text-white shadow-sm'
                                  : 'bg-muted text-muted-foreground'
                              )}
                            >
                              #{index + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-foreground truncate">
                                {dish.name}
                              </p>
                              <p className="text-[11px] text-muted-foreground sm:hidden">
                                {dish.ordersCount || dish.quantity} orders · {dish.quantity} portions ({share}%)
                              </p>
                            </div>
                          </div>

                          {/* Right: Metrics */}
                          <div className="flex items-center gap-6 shrink-0">
                            <div className="hidden sm:block text-right w-16">
                              <span className="text-xs font-semibold text-foreground">
                                {dish.ordersCount || dish.quantity}
                              </span>
                              <span className="text-[10px] text-muted-foreground block">orders</span>
                            </div>

                            <div className="hidden sm:block text-right w-16">
                              <span className="text-xs font-semibold text-foreground">
                                {dish.quantity}
                              </span>
                              <span className="text-[10px] text-muted-foreground block">sold ({share}%)</span>
                            </div>

                            <div className="text-right w-24">
                              <span className="text-sm font-black text-foreground">
                                ₹{dish.revenue?.toLocaleString('en-IN')}
                              </span>
                              <span className="text-[10px] text-emerald-500 font-bold block">
                                est. sales
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Popularity Progress Bar */}
                        <div className="w-full bg-muted/60 rounded-full h-2 overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-500',
                              index === 0
                                ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                                : index === 1
                                ? 'bg-gradient-to-r from-slate-400 to-slate-300'
                                : index === 2
                                ? 'bg-gradient-to-r from-amber-700 to-amber-600'
                                : 'bg-primary/80'
                            )}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Bar Chart View */
            <div className="h-80 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={top10Items}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 140, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#888888' }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#cbd5e1' }}
                    axisLine={false}
                    tickLine={false}
                    width={135}
                  />
                  <Tooltip content={<CustomChartTooltip valueSuffix=" portions" />} />
                  <Bar dataKey="quantity" name="Quantity Sold" fill="#ea580c" radius={[0, 6, 6, 0]} barSize={18}>
                    {top10Items.map((_, i) => (
                      <Cell
                        key={`cell-${i}`}
                        fill={i === 0 ? '#f59e0b' : i === 1 ? '#94a3b8' : i === 2 ? '#b45309' : '#ea580c'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
