'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Settings,
  Power,
  Zap,
  Eye,
  Percent,
  Palette,
  Image as ImageIcon,
  Upload,
  X,
  Users,
  ShieldCheck,
  Plus,
  Trash2,
  Lock,
  RefreshCw,
  Save,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Sparkles,
  ShoppingBag,
  Clock,
  RotateCcw,
  UserCheck,
  UserX,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import {
  RestaurantSettingsData,
  StaffMember,
  fetchRestaurantSettings,
  updateRestaurantSettings,
  fetchStaffMembers,
  createStaffMember,
  toggleStaffMemberStatus,
  deleteStaffMember,
} from '@/lib/staff-api';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui-kit/ErrorState';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

// Preset palette chips
const PRESET_COLORS = [
  { name: 'Terracotta', hex: '#EA580C' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Royal Indigo', hex: '#4F46E5' },
  { name: 'Crimson Rose', hex: '#E11D48' },
  { name: 'Amber Gold', hex: '#D97706' },
  { name: 'Midnight Slate', hex: '#334155' },
];

export default function DashboardSettingsPage() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();

  // Autosave toggle
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(false);

  // Local state for staged edits
  const [stagedSettings, setStagedSettings] = useState<RestaurantSettingsData>({
    acceptingOrders: true,
    autoAccept: false,
    taxPercent: 5,
    showPricesToCustomer: true,
    logoUrl: null,
    brandColor: '#EA580C',
    restaurantName: 'Bella Italia Trattoria',
  });

  const [isSaving, setIsSaving] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Staff modal state
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffRole, setStaffRole] = useState<'MANAGER' | 'WAITER' | 'KITCHEN'>('WAITER');
  const [staffPassword, setStaffPassword] = useState('staff123');
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [deletingStaff, setDeletingStaff] = useState<StaffMember | null>(null);

  // Query: Restaurant Settings
  const {
    data: serverSettings,
    isLoading: settingsLoading,
    isError: settingsError,
    isRefetching,
    refetch: refetchSettings,
  } = useQuery({
    queryKey: ['staff-restaurant-settings'],
    queryFn: () => fetchRestaurantSettings(token ?? ''),
    enabled: !!token,
    staleTime: 60_000,
  });

  // Query: Staff Members (Owner full authority)
  const isOwner =
    !user?.role ||
    user?.role?.toUpperCase() === 'OWNER' ||
    user?.role?.toUpperCase() === 'SUPER_ADMIN';

  const {
    data: staffMembers = [],
    isLoading: staffLoading,
    refetch: refetchStaff,
  } = useQuery({
    queryKey: ['staff-team-members'],
    queryFn: () => fetchStaffMembers(token ?? ''),
    enabled: !!token && isOwner,
    staleTime: 30_000,
  });

  // Sync server settings to local staged settings on load
  useEffect(() => {
    if (serverSettings) {
      setStagedSettings(serverSettings);
    }
  }, [serverSettings]);

  // Determine if there are pending unsaved changes
  const hasChanges = useMemo(() => {
    if (!serverSettings) return false;
    return (
      stagedSettings.acceptingOrders !== serverSettings.acceptingOrders ||
      stagedSettings.autoAccept !== serverSettings.autoAccept ||
      stagedSettings.taxPercent !== serverSettings.taxPercent ||
      stagedSettings.showPricesToCustomer !== serverSettings.showPricesToCustomer ||
      stagedSettings.logoUrl !== serverSettings.logoUrl ||
      stagedSettings.brandColor !== serverSettings.brandColor ||
      stagedSettings.restaurantName !== serverSettings.restaurantName
    );
  }, [stagedSettings, serverSettings]);

  // Save changes to server
  const handleSaveSettings = useCallback(
    async (overrideData?: Partial<RestaurantSettingsData>) => {
      if (!token) return;
      setIsSaving(true);
      const dataToSave = { ...stagedSettings, ...(overrideData || {}) };

      try {
        const updated = await updateRestaurantSettings(token, dataToSave);
        queryClient.setQueryData(['staff-restaurant-settings'], updated);
        queryClient.invalidateQueries({ queryKey: ['billing-settings'] });
        queryClient.invalidateQueries({ queryKey: ['staff-restaurant-settings'] });
        setStagedSettings(updated);

        // Update local auth session restaurant name if changed
        if (updated.restaurantName && typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('directdish_staff_session');
            if (raw) {
              const parsed = JSON.parse(raw);
              if (parsed.user) {
                parsed.user.restaurantName = updated.restaurantName;
                localStorage.setItem('directdish_staff_session', JSON.stringify(parsed));
              }
            }
          } catch {}
        }

        toast.success('Restaurant settings saved and published live');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to save settings');
      } finally {
        setIsSaving(false);
      }
    },
    [token, stagedSettings, queryClient]
  );

  // Helper for immediate/autosave updates
  const updateField = <K extends keyof RestaurantSettingsData>(
    key: K,
    val: RestaurantSettingsData[K]
  ) => {
    const updated = { ...stagedSettings, [key]: val };
    setStagedSettings(updated);

    if (autoSaveEnabled) {
      handleSaveSettings({ [key]: val });
    }
  };

  // Discard staged changes
  const handleDiscard = () => {
    if (serverSettings) {
      setStagedSettings(serverSettings);
      toast.info('Discarded pending changes');
    }
  };

  // Logo upload with client-side resize
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 400;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/webp', 0.85);
        updateField('logoUrl', dataUrl);
        toast.success('Logo uploaded');
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Remove logo
  const handleRemoveLogo = () => {
    updateField('logoUrl', null);
    if (logoInputRef.current) logoInputRef.current.value = '';
    toast.info('Logo removed');
  };

  // Staff creation
  const handleAddStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (!staffName.trim() || !staffPhone.trim()) {
      toast.error('Please enter name and phone number');
      return;
    }

    setIsAddingStaff(true);
    try {
      await createStaffMember(token, {
        name: staffName.trim(),
        phone: staffPhone.trim(),
        role: staffRole,
        password: staffPassword,
      });
      await queryClient.invalidateQueries({ queryKey: ['staff-team-members'] });
      toast.success(`Staff member ${staffName} added successfully`);
      setIsAddStaffOpen(false);
      setStaffName('');
      setStaffPhone('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add staff member');
    } finally {
      setIsAddingStaff(false);
    }
  };

  // Staff toggle active
  const handleToggleStaff = async (member: StaffMember) => {
    if (!token) return;
    try {
      await toggleStaffMemberStatus(token, member.id);
      await queryClient.invalidateQueries({ queryKey: ['staff-team-members'] });
      toast.success(
        `${member.name} is now ${!member.isActive ? 'Active' : 'Disabled'}`
      );
    } catch {
      toast.error('Failed to update staff status');
    }
  };

  // Staff delete
  const handleDeleteStaff = async () => {
    if (!token || !deletingStaff) return;
    try {
      await deleteStaffMember(token, deletingStaff.id);
      await queryClient.invalidateQueries({ queryKey: ['staff-team-members'] });
      toast.success(`Staff member ${deletingStaff.name} removed`);
      setDeletingStaff(null);
    } catch {
      toast.error('Failed to remove staff member');
    }
  };

  const brandColor = stagedSettings.brandColor || '#EA580C';

  return (
    <div className="flex flex-col h-full space-y-6 p-4 sm:p-6 max-w-5xl mx-auto pb-28">
      {/* ── Top Header ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border/50 pb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2.5">
            <Settings className="w-6 h-6 text-primary" />
            Restaurant Settings
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Configure live order intake, billing rates, menu branding, and staff access.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          {/* Autosave Switch */}
          <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-xl border border-border/60">
            <Switch
              checked={autoSaveEnabled}
              onCheckedChange={setAutoSaveEnabled}
              id="autosave-toggle"
              className="scale-85"
            />
            <label
              htmlFor="autosave-toggle"
              className="text-xs font-semibold cursor-pointer select-none text-muted-foreground hover:text-foreground"
            >
              Autosave
            </label>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => refetchSettings()}
            className="h-9 px-2.5"
            title="Refresh settings"
          >
            <RefreshCw className={cn('w-4 h-4', (settingsLoading || isRefetching) && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {/* ── Error and Loading States ── */}
      {settingsError && !serverSettings ? (
        <ErrorState
          title="Couldn't load restaurant settings"
          message="Failed to retrieve settings configuration. Please check your network and try refreshing."
          onRetry={() => refetchSettings()}
          retryLabel="Retry"
        />
      ) : settingsLoading && !serverSettings ? (
        <div className="space-y-6">
          <div className="h-48 rounded-2xl bg-card border border-border animate-pulse p-6" />
          <div className="h-48 rounded-2xl bg-card border border-border animate-pulse p-6" />
        </div>
      ) : (
        <>
          {/* ── SECTION 1: Ordering Settings Card ── */}
          <Card className="shadow-soft-xs">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Power className="w-5 h-5 text-primary" />
            <CardTitle>Ordering Rules</CardTitle>
          </div>
          <CardDescription>
            Control table ordering permissions, automated kitchen flows, and customer pricing visibility.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-2">
          {/* 1. Accepting Orders */}
          <div className="flex items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-card/60">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-foreground">Accepting Orders</span>
                {stagedSettings.acceptingOrders ? (
                  <Badge className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20 text-[11px] px-2 py-0.5 font-bold">
                    🟢 ON · Kitchen Open
                  </Badge>
                ) : (
                  <Badge variant="destructive" className="text-[11px] px-2 py-0.5 font-bold">
                    🔴 OFF · Not Accepting
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                When turned off, customers scanning the QR code will see a &quot;Kitchen is currently closed&quot;
                banner and won&apos;t be able to place new orders.
              </p>
            </div>
            <Switch
              checked={stagedSettings.acceptingOrders}
              onCheckedChange={(checked) => updateField('acceptingOrders', checked)}
              className="shrink-0"
            />
          </div>

          {/* 2. Auto-Accept Orders */}
          <div className="flex items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-card/60">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500" />
                <span className="font-bold text-sm text-foreground">Auto-Accept Orders</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Automatically transition submitted orders into the kitchen without requiring staff to press
                &quot;Accept&quot; on the Orders board.
              </p>
            </div>
            <Switch
              checked={stagedSettings.autoAccept}
              onCheckedChange={(checked) => updateField('autoAccept', checked)}
              className="shrink-0"
            />
          </div>

          {/* 3. Show Prices to Customers */}
          <div className="flex items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-card/60">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-indigo-500" />
                <span className="font-bold text-sm text-foreground">Show Prices to Customers</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Display item rates and order totals on the guest mobile menu. If disabled, prices are hidden.
              </p>
            </div>
            <Switch
              checked={stagedSettings.showPricesToCustomer}
              onCheckedChange={(checked) => updateField('showPricesToCustomer', checked)}
              className="shrink-0"
            />
          </div>
        </CardContent>
      </Card>

      {/* ── SECTION 2: Billing & Tax Card ── */}
      <Card className="shadow-soft-xs">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Percent className="w-5 h-5 text-primary" />
            <CardTitle>Billing & Tax Configuration</CardTitle>
          </div>
          <CardDescription>
            Configure value-added tax or GST rate computed on the customer bill and digital receipts.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-2">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-card/60">
            <div className="space-y-1 max-w-md">
              <span className="font-bold text-sm text-foreground">Tax Percentage (GST / VAT)</span>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Standard percentage calculated on food and beverage subtotal.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative w-28">
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={stagedSettings.taxPercent}
                  onChange={(e) =>
                    updateField('taxPercent', parseFloat(e.target.value) || 0)
                  }
                  className="pr-7 text-right font-bold text-sm h-10"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                  %
                </span>
              </div>
            </div>
          </div>

          {/* Live Tax Example Simulation */}
          <div className="p-3 bg-muted/50 rounded-xl border border-border/60 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
            <span>Simulation on ₹1,000 subtotal:</span>
            <span className="font-mono text-foreground font-bold">
              Tax: ₹{((1000 * (stagedSettings.taxPercent || 0)) / 100).toFixed(2)} → Total: ₹
              {(1000 + (1000 * (stagedSettings.taxPercent || 0)) / 100).toFixed(2)}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* ── SECTION 3: Branding & Live Customer Menu Preview ── */}
      <Card className="shadow-soft-xs">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-primary" />
            <CardTitle>Branding & Live Menu Preview</CardTitle>
          </div>
          <CardDescription>
            Customize your restaurant logo and signature brand color. Changes preview in real-time below.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Branding Controls (Col 7) */}
            <div className="lg:col-span-7 space-y-5">
              {/* Restaurant Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">
                  Restaurant Display Name
                </label>
                <Input
                  value={stagedSettings.restaurantName || ''}
                  onChange={(e) => updateField('restaurantName', e.target.value)}
                  placeholder="e.g. Bella Italia Trattoria"
                  className="h-10 text-sm font-semibold"
                />
              </div>

              {/* Logo Upload */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground block">
                  Restaurant Logo
                </label>
                <div className="flex items-center gap-3.5">
                  <div className="relative w-16 h-16 rounded-2xl border-2 border-dashed border-border bg-muted/40 overflow-hidden flex items-center justify-center shrink-0">
                    {stagedSettings.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={stagedSettings.logoUrl}
                        alt="Restaurant logo"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-muted-foreground/40" />
                    )}
                  </div>

                  <div className="space-y-1.5 flex-1">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => logoInputRef.current?.click()}
                        className="h-8 text-xs gap-1.5 font-semibold"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload Image
                      </Button>
                      {stagedSettings.logoUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleRemoveLogo}
                          className="h-8 text-xs text-destructive hover:bg-destructive/10"
                        >
                          <X className="w-3.5 h-3.5 mr-1" />
                          Remove
                        </Button>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      PNG, WebP or JPEG. Automatically cropped to high-res icon.
                    </p>
                  </div>
                </div>
              </div>

              {/* Brand Color Picker */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold text-muted-foreground block">
                  Brand Theme Color
                </label>

                {/* Preset Chips */}
                <div className="flex items-center gap-2 flex-wrap">
                  {PRESET_COLORS.map((color) => (
                    <button
                      key={color.hex}
                      type="button"
                      onClick={() => updateField('brandColor', color.hex)}
                      className={cn(
                        'flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition active:scale-95',
                        brandColor.toLowerCase() === color.hex.toLowerCase()
                          ? 'border-foreground shadow-soft-xs bg-muted/80'
                          : 'border-border/70 hover:bg-muted/40'
                      )}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10 shadow-soft-xs"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span>{color.name}</span>
                    </button>
                  ))}
                </div>

                {/* Custom Hex Input + Native Swatch */}
                <div className="flex items-center gap-2.5 pt-1">
                  <div className="relative flex items-center">
                    <input
                      type="color"
                      value={brandColor}
                      onChange={(e) => updateField('brandColor', e.target.value)}
                      className="w-9 h-9 rounded-xl border border-border cursor-pointer p-0.5 bg-background shrink-0"
                      title="Pick custom color"
                    />
                  </div>
                  <Input
                    type="text"
                    value={brandColor}
                    onChange={(e) => updateField('brandColor', e.target.value)}
                    placeholder="#EA580C"
                    className="w-32 font-mono uppercase text-xs h-9"
                  />
                  <span className="text-xs text-muted-foreground">Custom Hex code</span>
                </div>
              </div>
            </div>

            {/* Live Interactive Customer Menu Phone Mockup (Col 5) */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5" />
                Live Guest Menu Preview
              </div>

              {/* Phone Frame */}
              <div className="w-[270px] rounded-[2.2rem] border-4 border-slate-800 bg-slate-950 p-2.5 shadow-2xl overflow-hidden text-slate-100">
                {/* Speaker notch */}
                <div className="w-16 h-4 bg-slate-800 rounded-full mx-auto mb-2" />

                {/* Customer Menu Screen Mockup */}
                <div className="bg-slate-900 rounded-[1.6rem] p-3 text-xs space-y-3 min-h-[380px] flex flex-col justify-between border border-slate-800">
                  {/* Header */}
                  <div className="space-y-2 pb-2 border-b border-slate-800">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {stagedSettings.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={stagedSettings.logoUrl}
                            alt="Logo"
                            className="w-6 h-6 rounded-lg object-cover"
                          />
                        ) : (
                          <div
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-white text-[10px] font-black"
                            style={{ backgroundColor: brandColor }}
                          >
                            {stagedSettings.restaurantName?.charAt(0) || 'D'}
                          </div>
                        )}
                        <span className="font-bold text-[11px] truncate max-w-[120px]">
                          {stagedSettings.restaurantName || 'DirectDish'}
                        </span>
                      </div>
                      <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded-full font-semibold text-slate-300">
                        Table 7
                      </span>
                    </div>

                    {/* Operational Banner */}
                    {!stagedSettings.acceptingOrders ? (
                      <div className="p-1.5 bg-rose-500/20 text-rose-300 text-[10px] font-bold rounded-lg text-center border border-rose-500/30">
                        Kitchen currently closed
                      </div>
                    ) : (
                      <div className="p-1 bg-slate-800/80 text-slate-400 text-[10px] rounded-lg text-center">
                        Scan & Order · Fast Delivery
                      </div>
                    )}
                  </div>

                  {/* Sample Dish Card */}
                  <div className="bg-slate-950 rounded-xl p-2.5 border border-slate-800 space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-[11px] text-slate-100">
                          Truffle Margherita Pizza
                        </p>
                        <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                          San Marzano tomato, buffalo mozzarella
                        </p>
                      </div>
                      <span className="text-[9px] border border-green-500/50 text-green-400 px-1 rounded">
                        Veg
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="font-bold text-xs" style={{ color: brandColor }}>
                        {stagedSettings.showPricesToCustomer ? '₹480' : '—'}
                      </span>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white shadow-soft-xs"
                        style={{ backgroundColor: brandColor }}
                      >
                        + Add
                      </button>
                    </div>
                  </div>

                  {/* Sample Bottom Cart Pill */}
                  <div
                    className="p-2.5 rounded-xl text-white font-bold flex items-center justify-between shadow-lg mt-auto text-[11px]"
                    style={{ backgroundColor: brandColor }}
                  >
                    <span>1 Item</span>
                    <span className="underline">View Cart →</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── SECTION 4: Staff Management Card (Owner Only) ── */}
      <Card className="shadow-soft-xs">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              <CardTitle>Staff & Access Management</CardTitle>
            </div>
            {isOwner && (
              <Button
                size="sm"
                onClick={() => setIsAddStaffOpen(true)}
                className="gap-1.5 h-8 font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Staff User</span>
              </Button>
            )}
          </div>
          <CardDescription>
            Grant role-based access for Managers, Waiters, and Kitchen staff.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          {!isOwner ? (
            <div className="p-4 rounded-xl border border-dashed border-border bg-muted/30 text-center space-y-2">
              <ShieldAlert className="w-8 h-8 mx-auto text-amber-500 opacity-80" />
              <h4 className="text-sm font-bold text-foreground">
                Owner Privileges Required
              </h4>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                You are currently logged in with the <strong>{user?.role}</strong> role. Only the
                restaurant Owner can add, modify, or disable staff accounts.
              </p>
            </div>
          ) : staffLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-muted/60 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b border-border">
                  <tr className="text-left font-bold text-muted-foreground uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Staff Member</th>
                    <th className="py-2.5 px-3">Phone</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {staffMembers.map((member) => (
                    <tr key={member.id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-3 font-semibold text-foreground">
                        {member.name}
                      </td>
                      <td className="py-3 px-3 font-mono text-muted-foreground">
                        {member.phone}
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[10px] font-bold px-2 py-0.5',
                            member.role === 'OWNER' && 'border-purple-500/40 text-purple-600 bg-purple-500/10',
                            member.role === 'MANAGER' && 'border-indigo-500/40 text-indigo-600 bg-indigo-500/10',
                            member.role === 'WAITER' && 'border-amber-500/40 text-amber-600 bg-amber-500/10',
                            member.role === 'KITCHEN' && 'border-cyan-500/40 text-cyan-600 bg-cyan-500/10'
                          )}
                        >
                          {member.role}
                        </Badge>
                      </td>
                      <td className="py-3 px-3">
                        {member.isActive ? (
                          <Badge className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20 text-[10px]">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            Disabled
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {member.role !== 'OWNER' && (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleStaff(member)}
                              className="h-7 px-2 text-[11px]"
                              title={member.isActive ? 'Disable account' : 'Enable account'}
                            >
                              {member.isActive ? (
                                <UserX className="w-3.5 h-3.5 text-amber-500 mr-1" />
                              ) : (
                                <UserCheck className="w-3.5 h-3.5 text-green-500 mr-1" />
                              )}
                              {member.isActive ? 'Disable' : 'Enable'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeletingStaff(member)}
                              className="h-7 px-2 text-[11px] text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Add Staff Modal ── */}
      <Dialog open={isAddStaffOpen} onOpenChange={setIsAddStaffOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Add Staff Member
            </DialogTitle>
            <DialogDescription>
              Create credentials for floor waiters, kitchen staff, or shift managers.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddStaffSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">
                Full Name *
              </label>
              <Input
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="e.g. Marco Rossi"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">
                Phone Number (Login ID) *
              </label>
              <Input
                type="tel"
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                placeholder="e.g. 9876543212"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">
                Role Permission *
              </label>
              <Select
                value={staffRole}
                onValueChange={(v) => setStaffRole(v as 'MANAGER' | 'WAITER' | 'KITCHEN')}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select staff role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WAITER">Waiter (Orders & Tables view)</SelectItem>
                  <SelectItem value="KITCHEN">Kitchen (Live prep screen)</SelectItem>
                  <SelectItem value="MANAGER">Manager (Full operational controls)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">
                Password
              </label>
              <Input
                type="password"
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddStaffOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isAddingStaff}>
                {isAddingStaff ? 'Adding...' : 'Create Staff Member'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Delete Staff Confirmation Dialog ── */}
      <Dialog open={!!deletingStaff} onOpenChange={(o) => !o && setDeletingStaff(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-destructive" />
              Remove Staff User?
            </DialogTitle>
            <DialogDescription className="text-xs">
              Are you sure you want to remove <strong>{deletingStaff?.name}</strong>? They will no longer
              be able to log in to the dashboard.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeletingStaff(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteStaff}>
              Remove User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </>
      )}

      {/* ── Sticky Unsaved Changes Floating Bar ── */}
      <AnimatePresence>
        {hasChanges && !autoSaveEnabled && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-xl"
          >
            <div className="bg-slate-900 text-white rounded-2xl p-3.5 sm:p-4 shadow-2xl border border-slate-700/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                <span className="text-xs sm:text-sm font-bold">
                  You have unsaved changes
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleDiscard}
                  disabled={isSaving}
                  className="h-8 text-xs text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1" />
                  Discard
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleSaveSettings()}
                  disabled={isSaving}
                  className="h-8 text-xs font-bold bg-primary text-primary-foreground shadow-soft-xs"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5 mr-1.5" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
