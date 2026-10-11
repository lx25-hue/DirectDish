'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Sun,
  Moon,
  Sparkles,
  ArrowLeft,
  UtensilsCrossed,
  Bell,
  Trash2,
  Share2,
  Check,
  AlertTriangle,
  Info,
  CheckCircle2,
  ShoppingBag,
  Palette,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
} from '@/components/ui/select';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';

import {
  StatusBadge,
  OrderStatus,
  Money,
  EmptyState,
  ErrorState,
  PageHeader,
  ConnectionIndicator,
  ConnectionStatus,
  CardSkeleton,
  ListSkeleton,
} from '@/components/ui-kit';
import { hexToHsl } from '@/components/RestaurantThemeProvider';

export default function DesignSystemReviewPage() {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [switchChecked, setSwitchChecked] = useState(true);
  const [selectedCity, setSelectedCity] = useState('mumbai');
  const [brandColor, setBrandColor] = useState('#ea580c');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('online');

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return next;
    });
  };

  const handleBrandColorChange = (hex: string) => {
    setBrandColor(hex);
    const hsl = hexToHsl(hex);
    const root = document.documentElement;
    root.style.setProperty('--primary', hsl.stringVal);
    root.style.setProperty('--ring', hsl.stringVal);
    root.style.setProperty(
      '--primary-foreground',
      hsl.isLight ? '222.2 84% 4.9%' : '0 0% 100%'
    );
  };

  const statuses: OrderStatus[] = [
    'NEW',
    'ACCEPTED',
    'PREPARING',
    'READY',
    'SERVED',
    'REJECTED',
    'CANCELLED',
  ];

  const brandPresets = [
    { label: 'Warm Orange', hex: '#ea580c' },
    { label: 'Crimson Red', hex: '#dc2626' },
    { label: 'Emerald Mint', hex: '#059669' },
    { label: 'Midnight Indigo', hex: '#4f46e5' },
    { label: 'Golden Amber', hex: '#d97706' },
    { label: 'Rose Wine', hex: '#e11d48' },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-200">
      {/* Design System Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur px-4 sm:px-8 py-3.5 shadow-soft-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2 rounded-xl border border-border hover:bg-muted transition text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-base tracking-tight text-foreground">
                  DirectDish UI Kit
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                  Tokens &amp; Primitives
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Mobile-first &bull; 44px tap targets &bull; Light &amp; Dark modes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              onClick={toggleDarkMode}
              variant="outline"
              size="sm"
              className="gap-2 rounded-xl min-h-[40px]"
            >
              {isDarkMode ? (
                <>
                  <Sun className="w-4 h-4 text-amber-500" />
                  <span className="hidden sm:inline">Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-blue-500" />
                  <span className="hidden sm:inline">Dark Mode</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-12">
        {/* Section 0: Runtime Per-Restaurant Brand Color Controller */}
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="w-5 h-5 text-primary" />
                <CardTitle>Per-Restaurant Brand Color Token Override</CardTitle>
              </div>
              <span className="text-xs font-mono font-bold text-primary">
                Current: {brandColor}
              </span>
            </div>
            <CardDescription>
              The customer menu dynamically reads the restaurant&apos;s custom brand color from its settings and sets the <code>--primary</code> CSS variable at runtime. Click any preset below to see the entire UI adapt live:
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center gap-2.5">
              {brandPresets.map((preset) => (
                <button
                  key={preset.hex}
                  onClick={() => handleBrandColorChange(preset.hex)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                    brandColor === preset.hex
                      ? 'border-foreground bg-background shadow-soft'
                      : 'border-border bg-card hover:bg-muted text-muted-foreground'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span>{preset.label}</span>
                </button>
              ))}

              <div className="flex items-center gap-2 pl-2">
                <span className="text-xs font-medium text-muted-foreground">Custom:</span>
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => handleBrandColorChange(e.target.value)}
                  className="w-9 h-9 rounded-xl border border-border cursor-pointer bg-transparent"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Section 1: Semantic Order Status Badges */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                1. Semantic Order Status Badges
              </h2>
              <p className="text-xs text-muted-foreground">
                Tokens: new=blue, accepted=indigo, preparing=amber, ready=green, served=gray, danger=red
              </p>
            </div>
          </div>

          <div className="p-6 rounded-2xl border border-border bg-card space-y-4 shadow-soft">
            <div className="flex flex-wrap items-center gap-3">
              {statuses.map((status) => (
                <StatusBadge key={status} status={status} size="default" />
              ))}
            </div>

            <Separator />

            <div>
              <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                Badge Sizes (Small &bull; Default &bull; Large)
              </h4>
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge status="NEW" size="sm" />
                <StatusBadge status="PREPARING" size="default" />
                <StatusBadge status="READY" size="lg" />
                <StatusBadge status="ACCEPTED" showIcon={false} />
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Money Formatter */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-foreground">2. Money Formatter (Paise to ₹)</h2>
            <p className="text-xs text-muted-foreground">
              Formats raw backend integer paise with authentic Indian number grouping (1,50,000)
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl border border-border bg-card space-y-1 shadow-soft-xs">
              <span className="text-[11px] font-medium text-muted-foreground">Starter Dish</span>
              <div className="text-xl font-bold text-foreground">
                <Money paise={38000} />
              </div>
              <span className="text-[10px] text-muted-foreground font-mono">38000 paise &rarr; ₹380</span>
            </div>

            <div className="p-4 rounded-2xl border border-border bg-card space-y-1 shadow-soft-xs">
              <span className="text-[11px] font-medium text-muted-foreground">Family Meal (Decimals)</span>
              <div className="text-xl font-bold text-foreground">
                <Money paise={125050} showDecimals={true} />
              </div>
              <span className="text-[10px] text-muted-foreground font-mono">₹1,250.50</span>
            </div>

            <div className="p-4 rounded-2xl border border-border bg-card space-y-1 shadow-soft-xs">
              <span className="text-[11px] font-medium text-muted-foreground">Daily Table Total</span>
              <div className="text-xl font-bold text-foreground">
                <Money paise={2845000} />
              </div>
              <span className="text-[10px] text-muted-foreground font-mono">₹28,450 (thousands)</span>
            </div>

            <div className="p-4 rounded-2xl border border-border bg-card space-y-1 shadow-soft-xs">
              <span className="text-[11px] font-medium text-muted-foreground">Monthly Sales Volume</span>
              <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                <Money paise={154500000} />
              </div>
              <span className="text-[10px] text-muted-foreground font-mono">₹15,45,000 (lakhs)</span>
            </div>
          </div>
        </section>

        {/* Section 3: Buttons & Tap Targets */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              3. Buttons (Minimum 44x44px Tap Target)
            </h2>
            <p className="text-xs text-muted-foreground">
              Visible focus rings, soft shadows, WCAG AA text contrast, and active scaling
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-border bg-card space-y-6 shadow-soft">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="default">Primary Action</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="link">Link Style</Button>
            </div>

            <Separator />

            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm">Small (36px)</Button>
              <Button size="default">Default (44px min)</Button>
              <Button size="lg">Large (48px)</Button>
              <Button size="icon" aria-label="Alert icon button">
                <Bell className="w-4 h-4" />
              </Button>
              <Button disabled variant="default">
                Disabled State
              </Button>
            </div>
          </div>
        </section>

        {/* Section 4: Form Controls (Input, Textarea, Select, Switch) */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-foreground">4. Form Inputs &amp; Controls</h2>
            <p className="text-xs text-muted-foreground">
              Full width, 44px height, high-contrast borders, focus rings
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 rounded-2xl border border-border bg-card shadow-soft">
            <div className="space-y-3">
              <label className="text-xs font-bold text-foreground">Dish Name</label>
              <Input placeholder="e.g. Truffle Margherita Pizza" />
            </div>

            <div className="space-y-3">
              <label className="text-xs font-bold text-foreground">Select City / Location</label>
              <Select value={selectedCity} onValueChange={setSelectedCity}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a city" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Regions</SelectLabel>
                    <SelectItem value="mumbai">Mumbai, Maharashtra</SelectItem>
                    <SelectItem value="bangalore">Bangalore, Karnataka</SelectItem>
                    <SelectItem value="delhi">New Delhi, NCR</SelectItem>
                    <SelectItem value="kolkata">Kolkata, West Bengal</SelectItem>
                    <SelectItem value="agartala">Agartala, Tripura</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3 md:col-span-2">
              <label className="text-xs font-bold text-foreground">Kitchen Special Notes</label>
              <Textarea placeholder="Special requests, allergy notes, extra spicy, etc." />
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-muted/40 md:col-span-2">
              <div>
                <h4 className="text-sm font-bold text-foreground">Auto-accept incoming orders</h4>
                <p className="text-xs text-muted-foreground">
                  Send tickets straight to kitchen queue without waiter confirmation
                </p>
              </div>
              <Switch checked={switchChecked} onCheckedChange={setSwitchChecked} />
            </div>
          </div>
        </section>

        {/* Section 5: Overlays (Dialog, Sheet, Dropdown, Tooltip, Toasts) */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-foreground">5. Overlays &amp; Interactive Triggers</h2>
            <p className="text-xs text-muted-foreground">
              Dialog modals, bottom slide-out sheets, tooltips, and Sonner toasts
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-border bg-card flex flex-wrap items-center gap-3 shadow-soft">
            {/* Dialog Trigger */}
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline">Open Modal Dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Close Table #4 Session?</DialogTitle>
                  <DialogDescription>
                    All 3 orders have been served. This will conclude the table tab and release the QR token for the next diner party.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Cancel</Button>
                  </DialogClose>
                  <Button variant="default">Confirm Table Close</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Bottom Sheet Trigger */}
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline">Open Cart Sheet (Bottom)</Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="max-w-md mx-auto">
                <SheetHeader>
                  <SheetTitle>Table 4 Cart (2 Items)</SheetTitle>
                  <SheetDescription>
                    Review items before sending to the kitchen queue.
                  </SheetDescription>
                </SheetHeader>
                <div className="py-4 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span>1x Margherita D.O.P.</span>
                    <span className="font-bold">₹520</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span>1x Truffle Burrata</span>
                    <span className="font-bold">₹380</span>
                  </div>
                </div>
                <SheetFooter>
                  <Button className="w-full">Place Order &rarr;</Button>
                </SheetFooter>
              </SheetContent>
            </Sheet>

            {/* Dropdown Menu Trigger */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">Dropdown Menu</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuLabel>Order #14 Actions</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => toast.success('Ticket reprinted')}>
                  Print 80mm Slip
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => toast.info('Order marked served')}>
                  Mark Served
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={() => toast.error('Order rejected')}
                >
                  Reject Order
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Tooltip Provider */}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="secondary" size="icon" aria-label="Share table QR">
                    <Share2 className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Share or export Table QR</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            {/* Sonner Toast Triggers */}
            <Button
              variant="outline"
              onClick={() => toast.success('New Order #18 Received from Table 4')}
            >
              Toast Success
            </Button>
            <Button
              variant="outline"
              onClick={() => toast.error('Connection dropped. Retrying in background...')}
            >
              Toast Error
            </Button>
          </div>
        </section>

        {/* Section 6: UI-Kit Shared State Blocks */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              6. Shared UI-Kit State Components
            </h2>
            <p className="text-xs text-muted-foreground">
              ConnectionIndicator, PageHeader, EmptyState, ErrorState, Skeletons
            </p>
          </div>

          <div className="space-y-6">
            {/* Connection Indicators */}
            <div className="p-4 rounded-2xl border border-border bg-card flex flex-wrap items-center gap-4 shadow-soft-xs">
              <span className="text-xs font-bold text-muted-foreground">Socket States:</span>
              <ConnectionIndicator status="online" showText={true} />
              <ConnectionIndicator status="reconnecting" showText={true} />
              <ConnectionIndicator status="offline" showText={true} />
            </div>

            {/* Page Header Demo */}
            <div className="p-6 rounded-2xl border border-border bg-card shadow-soft">
              <PageHeader
                title="Table 4 Active Session"
                subtitle="Diners seated 24 mins ago &bull; 2 orders sent to kitchen"
                badge={<StatusBadge status="PREPARING" />}
                actions={
                  <>
                    <Button variant="outline" size="sm">
                      Print Summary
                    </Button>
                    <Button variant="default" size="sm">
                      Close Table
                    </Button>
                  </>
                }
              />
            </div>

            {/* Empty State & Error State in 2 columns */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <EmptyState
                icon={ShoppingBag}
                title="No active orders at Table 4"
                description="Your dining session is open. Scan or tap items from the menu to submit your first round."
                action={{
                  label: 'View Food Menu',
                  onClick: () => toast.info('Navigating to menu...'),
                }}
              />

              <ErrorState
                title="Could not load orders"
                message="Your connection to the restaurant server timed out. Your cart is preserved safely in local storage."
                onRetry={() => toast.success('Reconnected successfully')}
              />
            </div>

            {/* Skeletons */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Loading Skeletons
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <CardSkeleton />
                <ListSkeleton count={2} />
              </div>
            </div>
          </div>
        </section>

        {/* Section 7: Tables and Data Display */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-foreground">7. Data Table Primitive</h2>
            <p className="text-xs text-muted-foreground">
              Accessible tabular display for orders and table telemetry
            </p>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order #</TableHead>
                <TableHead>Table</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Items</TableHead>
                <TableHead className="text-right">Estimated Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-mono font-bold">#14</TableCell>
                <TableCell className="font-semibold">Table 4</TableCell>
                <TableCell>
                  <StatusBadge status="PREPARING" size="sm" />
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  1x Margherita, 1x Truffle Bruschetta
                </TableCell>
                <TableCell className="text-right font-bold">
                  <Money paise={94500} />
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-mono font-bold">#15</TableCell>
                <TableCell className="font-semibold">Table 2</TableCell>
                <TableCell>
                  <StatusBadge status="READY" size="sm" />
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  2x Diavola Spicy Salami
                </TableCell>
                <TableCell className="text-right font-bold">
                  <Money paise={134400} />
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-mono font-bold">#16</TableCell>
                <TableCell className="font-semibold">Table 7</TableCell>
                <TableCell>
                  <StatusBadge status="NEW" size="sm" />
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  1x Tagliatelle al Funghi, 1x Tiramisu
                </TableCell>
                <TableCell className="text-right font-bold">
                  <Money paise={94500} />
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </section>
      </main>
    </div>
  );
}
