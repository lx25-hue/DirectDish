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
import { Flame, Award } from 'lucide-react';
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
  top10Items: Array<{ name: string; quantity: number; revenuePaise: number }>;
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

      {/* ── Chart 3: Top 10 Best-Selling Items ── */}
      <Card className="shadow-soft-xs">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" />
                Top 10 Best-Selling Dishes
              </CardTitle>
              <CardDescription className="text-xs">
                Ranked by volume sold · Revenue estimated, based on orders
              </CardDescription>
            </div>
            <span className="text-xs font-semibold text-muted-foreground">
              {top10Items.length} menu items
            </span>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {top10Items.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-muted-foreground">
              No dish order data available for this range
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={top10Items}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 100, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#888888' }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#cbd5e1' }}
                    axisLine={false}
                    tickLine={false}
                    width={95}
                  />
                  <Tooltip content={<CustomChartTooltip valueSuffix=" portions" />} />
                  <Bar dataKey="quantity" name="Quantity Sold" fill="#ea580c" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
