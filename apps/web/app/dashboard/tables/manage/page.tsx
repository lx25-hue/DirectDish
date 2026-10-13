'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import {
  QrCode,
  Plus,
  RefreshCw,
  Printer,
  Users,
  Search,
  Download,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldAlert,
  ArrowLeft,
  LayoutGrid,
  Filter,
  Layers,
  Copy,
  Eye,
  Check,
  Power,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import {
  StaffTable,
  fetchAllTables,
  createTable,
  bulkCreateTables,
  regenerateTableQr,
  deactivateTable,
  fetchRestaurantSettings,
} from '@/lib/staff-api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui-kit/EmptyState';
import { ErrorState } from '@/components/ui-kit/ErrorState';
import { cn } from '@/lib/utils';

// Helper component to render QR image asynchronously
function QrThumbnail({
  url,
  size = 96,
  className,
}: {
  url: string;
  size?: number;
  className?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    QRCode.toDataURL(url, {
      width: size * 2,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((res) => {
        if (isMounted) setDataUrl(res);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [url, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={cn('rounded-xl bg-muted animate-pulse shrink-0 flex items-center justify-center', className)}
      >
        <QrCode className="w-5 h-5 text-muted-foreground/30 animate-spin" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={dataUrl}
      alt="QR Code"
      style={{ width: size, height: size }}
      className={cn('rounded-xl border border-border bg-white p-1 shrink-0 shadow-soft-xs', className)}
    />
  );
}

export default function DashboardManageTablesPage() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'single' | 'bulk'>('bulk');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printPerPage, setPrintPerPage] = useState<6 | 12>(6);

  // Single Table Form
  const [singleTableNumber, setSingleTableNumber] = useState('');
  const [singleCapacity, setSingleCapacity] = useState('4');

  // Bulk Table Form
  const [bulkPrefix, setBulkPrefix] = useState('Table ');
  const [bulkStartNum, setBulkStartNum] = useState('1');
  const [bulkEndNum, setBulkEndNum] = useState('10');
  const [bulkCapacity, setBulkCapacity] = useState('4');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Regenerate Confirmation Modal
  const [regeneratingTable, setRegeneratingTable] = useState<StaffTable | null>(null);
  const [isRegenerating, setIsRegenerating] = useState(false);

  // Copied token indicator
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Fetch Tables
  const {
    data: tables = [],
    isLoading,
    isError,
    isRefetching,
    refetch,
  } = useQuery<StaffTable[]>({
    queryKey: ['staff-manage-tables'],
    queryFn: () => fetchAllTables(token ?? ''),
    enabled: !!token,
    staleTime: 30_000,
  });

  // Fetch Restaurant Settings (for restaurant name on printable QR)
  const { data: restaurantSettings } = useQuery({
    queryKey: ['restaurant-settings'],
    queryFn: () => fetchRestaurantSettings(token ?? ''),
    enabled: !!token,
    staleTime: 60_000,
  });

  const restaurantName =
    restaurantSettings?.restaurantName || user?.restaurantName || 'DirectDish Restaurant';
  const restaurantSlug = useMemo(() => {
    if ((user as any)?.restaurantSlug && (user as any).restaurantSlug !== 'demo') {
      return (user as any).restaurantSlug;
    }
    const targetId = user?.restaurantId;
    if (targetId && targetId !== 'demo') {
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('directdish_demo_admin_restaurants');
          if (stored) {
            const list = JSON.parse(stored);
            const found = list.find((r: any) => r.id === targetId || r.slug === targetId);
            if (found?.slug) return found.slug;
          }
        } catch {}
      }
      return targetId.replace(/^rest[_-]/, '').toLowerCase();
    }
    return 'demo';
  }, [user]);

  // Helper to compute table customer URL
  const getTableCustomerUrl = useCallback(
    (qrToken: string) => {
      const origin =
        typeof window !== 'undefined' && window.location.origin
          ? window.location.origin
          : 'https://directdish.app';
      return `${origin}/r/${restaurantSlug}/t/${qrToken}`;
    },
    [restaurantSlug]
  );

  // Helper to compute table short label URL
  const getTableShortUrl = useCallback(
    (qrToken: string) => {
      return `directdish.app/r/${restaurantSlug}/t/${qrToken.slice(0, 8)}`;
    },
    [restaurantSlug]
  );

  // Download QR code as PNG
  const handleDownloadQr = async (table: StaffTable) => {
    try {
      const targetUrl = getTableCustomerUrl(table.qrToken);
      const dataUrl = await QRCode.toDataURL(targetUrl, {
        width: 1024,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      });

      const a = document.createElement('a');
      a.href = dataUrl;
      const safeName = table.tableNumber.toLowerCase().replace(/[^a-z0-9]/g, '-');
      a.download = `${safeName}-qr.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      toast.success(`Downloaded QR code for ${table.tableNumber}`);
    } catch {
      toast.error('Failed to generate QR PNG');
    }
  };

  // Copy table link
  const handleCopyLink = (table: StaffTable) => {
    const url = getTableCustomerUrl(table.qrToken);
    navigator.clipboard.writeText(url);
    setCopiedId(table.id);
    toast.success(`Copied menu link for ${table.tableNumber}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Toggle active/inactive
  const handleToggleActive = async (table: StaffTable) => {
    if (!token) return;
    try {
      // Optimistic update
      queryClient.setQueryData<StaffTable[]>(['staff-manage-tables'], (prev) =>
        prev?.map((t) => (t.id === table.id ? { ...t, isActive: !t.isActive } : t))
      );

      await deactivateTable(token, table.id);
      toast.success(
        `${table.tableNumber} is now ${!table.isActive ? 'Active' : 'Deactivated'}`
      );
    } catch {
      queryClient.invalidateQueries({ queryKey: ['staff-manage-tables'] });
      toast.error('Failed to update table status');
    }
  };

  // Regenerate QR action
  const handleConfirmRegenerate = async () => {
    if (!token || !regeneratingTable) return;
    setIsRegenerating(true);
    try {
      await regenerateTableQr(token, regeneratingTable.id);
      await queryClient.invalidateQueries({ queryKey: ['staff-manage-tables'] });
      toast.success(
        `QR Code for ${regeneratingTable.tableNumber} regenerated. Old QR & session expired.`
      );
      setRegeneratingTable(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to regenerate QR code');
    } finally {
      setIsRegenerating(false);
    }
  };

  // Add Table Submit (Single or Bulk)
  const handleAddTablesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setIsSubmitting(true);

    try {
      if (addMode === 'single') {
        if (!singleTableNumber.trim()) {
          toast.error('Please enter a table number');
          setIsSubmitting(false);
          return;
        }
        await createTable(
          token,
          singleTableNumber.trim(),
          parseInt(singleCapacity, 10) || 4
        );
        toast.success(`Added ${singleTableNumber.trim()}`);
      } else {
        const start = parseInt(bulkStartNum, 10);
        const end = parseInt(bulkEndNum, 10);
        const cap = parseInt(bulkCapacity, 10) || 4;

        if (isNaN(start) || isNaN(end) || start > end) {
          toast.error('Start number must be less than or equal to End number');
          setIsSubmitting(false);
          return;
        }

        const count = end - start + 1;
        if (count > 50) {
          toast.error('You can add up to 50 tables at a time');
          setIsSubmitting(false);
          return;
        }

        await bulkCreateTables(token, {
          startNumber: start,
          endNumber: end,
          prefix: bulkPrefix,
          capacity: cap,
        });

        toast.success(`Successfully created ${count} tables (${bulkPrefix}${start} to ${bulkPrefix}${end})`);
      }

      setIsAddModalOpen(false);
      setSingleTableNumber('');
      await queryClient.invalidateQueries({ queryKey: ['staff-manage-tables'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create tables');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered tables list
  const filteredTables = useMemo(() => {
    return tables.filter((t) => {
      if (statusFilter === 'ACTIVE' && !t.isActive) return false;
      if (statusFilter === 'INACTIVE' && t.isActive) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return t.tableNumber.toLowerCase().includes(q);
      }
      return true;
    });
  }, [tables, statusFilter, searchQuery]);

  // Bulk count preview
  const bulkCount = useMemo(() => {
    const s = parseInt(bulkStartNum, 10);
    const e = parseInt(bulkEndNum, 10);
    if (isNaN(s) || isNaN(e) || s > e) return 0;
    return e - s + 1;
  }, [bulkStartNum, bulkEndNum]);

  return (
    <div className="flex flex-col h-full space-y-5 p-4 sm:p-6 max-w-7xl mx-auto">
      {/* ── Top Bar & Actions ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border/50 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Button variant="ghost" size="sm" asChild className="h-8 px-2 -ml-2 text-muted-foreground hover:text-foreground">
              <Link href="/dashboard/tables">
                <ArrowLeft className="w-4 h-4 mr-1" />
                Floor View
              </Link>
            </Button>
            <span className="text-muted-foreground/40">/</span>
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Management
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2.5">
            <QrCode className="w-6 h-6 text-primary" />
            Table & QR Code Directory
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Manage table capacities, print thermal/A4 QR sheets, or regenerate tokens for security.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
          {/* Print All QRs Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsPrintModalOpen(true)}
            disabled={tables.length === 0}
            className="gap-2 h-9 flex-1 sm:flex-initial"
          >
            <Printer className="w-4 h-4 text-primary" />
            <span>Print All QR Codes</span>
          </Button>

          {/* Add Tables Button */}
          <Button
            size="sm"
            onClick={() => setIsAddModalOpen(true)}
            className="gap-1.5 h-9 flex-1 sm:flex-initial shadow-soft-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Tables</span>
          </Button>

          {/* Refresh */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="h-9 px-2.5"
            title="Refresh"
          >
            <RefreshCw className={cn('w-4 h-4', (isLoading || isRefetching) && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {/* ── Search & Filter Controls ── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card border border-border rounded-2xl p-3 shadow-soft-xs">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by table number..."
            className="pl-9 h-9 text-xs sm:text-sm bg-background border-border/80"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={cn(
              'px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0',
              statusFilter === 'ALL'
                ? 'bg-primary text-primary-foreground shadow-soft-xs'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            )}
          >
            All ({tables.length})
          </button>
          <button
            onClick={() => setStatusFilter('ACTIVE')}
            className={cn(
              'px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0',
              statusFilter === 'ACTIVE'
                ? 'bg-primary text-primary-foreground shadow-soft-xs'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            )}
          >
            Active ({tables.filter((t) => t.isActive).length})
          </button>
          <button
            onClick={() => setStatusFilter('INACTIVE')}
            className={cn(
              'px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0',
              statusFilter === 'INACTIVE'
                ? 'bg-primary text-primary-foreground shadow-soft-xs'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            )}
          >
            Inactive ({tables.filter((t) => !t.isActive).length})
          </button>
        </div>
      </div>

      {/* ── Table Cards Grid ── */}
      {isError && tables.length === 0 ? (
        <ErrorState
          title="Couldn't load restaurant tables"
          message="Failed to fetch table records. Please check your network and try refreshing."
          onRetry={() => refetch()}
          retryLabel="Retry"
        />
      ) : isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-44 rounded-2xl border border-border bg-card p-4 animate-pulse" />
          ))}
        </div>
      ) : filteredTables.length === 0 ? (
        <EmptyState
          icon={QrCode}
          title={searchQuery ? 'No tables found' : 'No tables added yet'}
          description={
            searchQuery
              ? `No tables match "${searchQuery}". Clear your search or filter.`
              : 'Add single or multiple tables in seconds to generate ready-to-order QR codes.'
          }
          action={
            searchQuery
              ? { label: 'Clear search', onClick: () => setSearchQuery('') }
              : { label: 'Add tables now', onClick: () => setIsAddModalOpen(true) }
          }
        />
      ) : (
        <motion.div
          layout
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          <AnimatePresence mode="popLayout">
            {filteredTables.map((table) => {
              const customerUrl = getCustomerUrl(table.qrToken);
              const shortUrl = getTableShortUrl(table.qrToken);

              function getCustomerUrl(qrToken: string) {
                return getTableCustomerUrl(qrToken);
              }

              return (
                <motion.div
                  key={table.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className={cn(
                    'group relative rounded-2xl border bg-card p-4 transition-all duration-200 hover:shadow-soft-md flex flex-col justify-between gap-3',
                    !table.isActive && 'opacity-65 border-dashed bg-muted/30'
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    {/* Rendered Live QR Thumbnail */}
                    <div className="relative group/qr shrink-0">
                      <QrThumbnail url={customerUrl} size={88} />
                      <button
                        onClick={() => handleDownloadQr(table)}
                        className="absolute inset-0 bg-black/60 rounded-xl opacity-0 group-hover/qr:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-bold gap-1"
                        title="Download PNG"
                      >
                        <Download className="w-4 h-4" />
                        <span>PNG</span>
                      </button>
                    </div>

                    {/* Table Info */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <h3 className="font-bold text-base text-foreground truncate">
                          {table.tableNumber}
                        </h3>
                        {table.isActive ? (
                          <Badge variant="outline" className="border-green-500/40 text-green-600 dark:text-green-400 bg-green-500/10 text-[10px] px-2 py-0.5">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-muted-foreground text-[10px] px-2 py-0.5">
                            Inactive
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Users className="w-3.5 h-3.5" />
                        <span>{table.capacity} Seats</span>
                      </div>

                      {/* URL display + quick copy */}
                      <div className="pt-1 flex items-center gap-1">
                        <button
                          onClick={() => handleCopyLink(table)}
                          className="text-[11px] font-mono text-muted-foreground hover:text-foreground bg-muted/60 px-2 py-0.5 rounded-md truncate max-w-[170px] text-left transition flex items-center gap-1"
                          title="Click to copy customer URL"
                        >
                          <span className="truncate">{shortUrl}</span>
                          {copiedId === table.id ? (
                            <Check className="w-3 h-3 text-green-500 shrink-0" />
                          ) : (
                            <Copy className="w-3 h-3 opacity-60 shrink-0" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Table Action Buttons */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                    <div className="flex items-center gap-1.5">
                      {/* Download QR Button */}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownloadQr(table)}
                        className="h-8 px-2.5 text-xs gap-1"
                        title="Download QR as PNG"
                      >
                        <Download className="w-3.5 h-3.5 text-primary" />
                        <span>Download</span>
                      </Button>

                      {/* Regenerate QR Button */}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setRegeneratingTable(table)}
                        className="h-8 px-2.5 text-xs gap-1 hover:text-amber-600 hover:border-amber-500/40"
                        title="Regenerate QR token"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
                        <span>Regenerate</span>
                      </Button>
                    </div>

                    {/* Toggle Deactivate/Activate */}
                    <Button
                      variant={table.isActive ? 'ghost' : 'outline'}
                      size="sm"
                      onClick={() => handleToggleActive(table)}
                      className={cn(
                        'h-8 px-2 text-xs',
                        table.isActive
                          ? 'text-muted-foreground hover:text-destructive hover:bg-destructive/10'
                          : 'text-green-600 border-green-500/40 hover:bg-green-500/10'
                      )}
                      title={table.isActive ? 'Deactivate table' : 'Activate table'}
                    >
                      <Power className="w-3.5 h-3.5 mr-1" />
                      {table.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      {/* ── Add Tables Modal (Single or Bulk) ── */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5 text-primary" />
              Add Tables
            </DialogTitle>
            <DialogDescription>
              Create a single table or generate sequential tables in bulk.
            </DialogDescription>
          </DialogHeader>

          <Tabs value={addMode} onValueChange={(v) => setAddMode(v as 'single' | 'bulk')} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-4">
              <TabsTrigger value="bulk" className="text-xs">
                <Layers className="w-3.5 h-3.5 mr-1.5" />
                Bulk Add (Range)
              </TabsTrigger>
              <TabsTrigger value="single" className="text-xs">
                Single Table
              </TabsTrigger>
            </TabsList>

            <form onSubmit={handleAddTablesSubmit} className="space-y-4">
              <TabsContent value="bulk" className="space-y-4 m-0">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-1">
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Prefix</label>
                    <Input
                      value={bulkPrefix}
                      onChange={(e) => setBulkPrefix(e.target.value)}
                      placeholder="e.g. Table "
                      className="text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">From (#)</label>
                    <Input
                      type="number"
                      min="1"
                      value={bulkStartNum}
                      onChange={(e) => setBulkStartNum(e.target.value)}
                      placeholder="1"
                      className="text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">To (#)</label>
                    <Input
                      type="number"
                      min="1"
                      value={bulkEndNum}
                      onChange={(e) => setBulkEndNum(e.target.value)}
                      placeholder="20"
                      className="text-xs"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1">
                    Default Capacity per Table (Seats)
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max="50"
                    value={bulkCapacity}
                    onChange={(e) => setBulkCapacity(e.target.value)}
                    placeholder="4"
                    className="text-xs"
                    required
                  />
                </div>

                {/* Bulk preview note */}
                <div className="p-3 bg-muted/60 rounded-xl border border-border/60 text-xs text-muted-foreground flex items-center justify-between">
                  <span>Tables to generate:</span>
                  <span className="font-bold text-foreground">
                    {bulkCount > 0
                      ? `${bulkCount} tables (${bulkPrefix}${bulkStartNum} to ${bulkPrefix}${bulkEndNum})`
                      : 'Invalid range'}
                  </span>
                </div>
              </TabsContent>

              <TabsContent value="single" className="space-y-4 m-0">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1">
                    Table Identifier / Number *
                  </label>
                  <Input
                    value={singleTableNumber}
                    onChange={(e) => setSingleTableNumber(e.target.value)}
                    placeholder="e.g. Table 9, Rooftop 3, Bar 2"
                    className="text-xs"
                    required={addMode === 'single'}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1">
                    Capacity (Seats) *
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max="50"
                    value={singleCapacity}
                    onChange={(e) => setSingleCapacity(e.target.value)}
                    placeholder="4"
                    className="text-xs"
                    required
                  />
                </div>
              </TabsContent>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-1.5 animate-spin" />
                      Creating...
                    </>
                  ) : addMode === 'bulk' ? (
                    `Generate ${bulkCount} Tables`
                  ) : (
                    'Add Table'
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* ── Regenerate Confirmation Dialog ── */}
      <Dialog open={!!regeneratingTable} onOpenChange={(o) => !o && setRegeneratingTable(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="w-5 h-5 text-destructive" />
              Regenerate QR for {regeneratingTable?.tableNumber}?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed pt-2">
              <strong>Warning:</strong> Regenerating will permanently invalidate the old QR code.
              Any open dining session on this table will close immediately, and customers must scan the
              new QR code to order.
            </DialogDescription>
          </DialogHeader>

          <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              Remember to print and replace the physical QR standee on the table right after regenerating.
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setRegeneratingTable(null)}
              disabled={isRegenerating}
            >
              Keep Existing QR
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmRegenerate}
              disabled={isRegenerating}
            >
              {isRegenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-1.5 animate-spin" />
                  Regenerating...
                </>
              ) : (
                'Regenerate QR Code'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Printable A4 Sheet Modal ── */}
      <Dialog open={isPrintModalOpen} onOpenChange={setIsPrintModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-4 sm:p-6 print:p-0 print:max-w-none print:max-h-none print:border-none print:shadow-none">
          <div className="print:hidden flex items-center justify-between pb-4 border-b border-border gap-3">
            <div>
              <DialogTitle className="text-lg font-bold flex items-center gap-2">
                <Printer className="w-5 h-5 text-primary" />
                Printable A4 QR Codes Sheet
              </DialogTitle>
              <DialogDescription className="text-xs">
                Clean cut-out cards for table stands or acrylic holders.
              </DialogDescription>
            </div>

            <div className="flex items-center gap-2">
              {/* Density toggle: 6 or 12 per page */}
              <div className="flex items-center border border-border rounded-xl p-0.5 text-xs">
                <button
                  onClick={() => setPrintPerPage(6)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg font-medium transition',
                    printPerPage === 6 ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                  )}
                >
                  6 / page (Large)
                </button>
                <button
                  onClick={() => setPrintPerPage(12)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg font-medium transition',
                    printPerPage === 12 ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                  )}
                >
                  12 / page (Compact)
                </button>
              </div>

              <Button
                size="sm"
                onClick={() => window.print()}
                className="gap-1.5 h-8 font-bold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Sheet</span>
              </Button>
            </div>
          </div>

          {/* Printable Sheet Canvas */}
          <div className="my-2 p-2 bg-muted/20 rounded-2xl print:bg-white print:p-0 print:m-0">
            <div
              className={cn(
                'grid gap-4 print:gap-3',
                printPerPage === 6
                  ? 'grid-cols-2 md:grid-cols-2 lg:grid-cols-2 print:grid-cols-2'
                  : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-3 print:grid-cols-3'
              )}
            >
              {tables.map((table) => {
                const customerUrl = getTableCustomerUrl(table.qrToken);
                const shortUrl = getTableShortUrl(table.qrToken);

                return (
                  <div
                    key={table.id}
                    className={cn(
                      'border-2 border-dashed border-slate-300 rounded-2xl p-4 bg-white text-slate-900 flex flex-col items-center text-center justify-between shadow-soft-xs page-break-inside-avoid print:border-slate-400 print:shadow-none',
                      printPerPage === 6 ? 'min-h-[280px]' : 'min-h-[220px]'
                    )}
                    style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
                  >
                    {/* Top: Restaurant Name */}
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {restaurantName}
                      </p>
                      <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest mt-0.5">
                        SCAN TO ORDER
                      </h4>
                    </div>

                    {/* Middle: Crisp QR Code */}
                    <div className="my-2">
                      <QrThumbnail
                        url={customerUrl}
                        size={printPerPage === 6 ? 130 : 96}
                        className="border-0 shadow-none"
                      />
                    </div>

                    {/* Bottom: Table Number + Short URL */}
                    <div>
                      <div className="inline-block px-3 py-1 bg-slate-900 text-white rounded-xl text-sm font-black tracking-wide">
                        {table.tableNumber.toUpperCase()}
                      </div>
                      <p className="text-[10px] font-mono text-slate-500 mt-1.5 truncate max-w-[190px]">
                        {shortUrl}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="print:hidden flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setIsPrintModalOpen(false)}>
              Close
            </Button>
            <Button size="sm" onClick={() => window.print()} className="gap-1.5">
              <Printer className="w-3.5 h-3.5" />
              <span>Print Now</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
