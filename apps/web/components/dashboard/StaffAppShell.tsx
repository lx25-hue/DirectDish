'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ClipboardList,
  LayoutGrid,
  UtensilsCrossed,
  BarChart3,
  Settings,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  LogOut,
  User,
  ChefHat,
  Crown,
  ConciergeBell,
  Sparkles,
  ChevronRight,
  Shield,
  Layers,
  History,
  Receipt,
} from 'lucide-react';
import { useAuth, UserRole } from '@/lib/auth';
import { ConnectionIndicator } from '@/components/ui-kit/ConnectionIndicator';
import { isSoundEnabled, setSoundEnabled, playNotificationChime } from '@/lib/sound';
import { getInitialTheme, toggleTheme, applyTheme, ThemeMode } from '@/lib/theme';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  badge?: string;
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    name: 'Orders',
    href: '/dashboard/orders',
    icon: ClipboardList,
    roles: ['OWNER', 'MANAGER', 'WAITER'],
  },
  {
    name: 'Billing',
    href: '/dashboard/billing',
    icon: Receipt,
    roles: ['OWNER', 'MANAGER', 'WAITER'],
  },
  {
    name: 'Tables',
    href: '/dashboard/tables',
    icon: LayoutGrid,
    roles: ['OWNER', 'MANAGER', 'WAITER'],
  },
  {
    name: 'Menu',
    href: '/dashboard/menu',
    icon: UtensilsCrossed,
    roles: ['OWNER', 'MANAGER'],
  },
  {
    name: 'Reports',
    href: '/dashboard/reports',
    icon: BarChart3,
    roles: ['OWNER', 'MANAGER'],
  },
  {
    name: 'Settings',
    href: '/dashboard/settings',
    icon: Settings,
    roles: ['OWNER', 'MANAGER'],
  },
];

interface StaffAppShellProps {
  children: React.ReactNode;
}

export function StaffAppShell({ children }: StaffAppShellProps) {
  const { user, isLoading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  // Audio / Sound state
  const [soundActive, setSoundActive] = useState<boolean>(true);

  // Theme state
  const [currentTheme, setCurrentTheme] = useState<ThemeMode>('light');

  // Socket realtime state (true by default or synced with socket)
  const [isRealtimeOnline, setIsRealtimeOnline] = useState(true);

  // Initialize theme and audio
  useEffect(() => {
    const theme = getInitialTheme();
    setCurrentTheme(theme);
    applyTheme(theme);

    setSoundActive(isSoundEnabled());

    const handleThemeChange = (e: CustomEvent<ThemeMode>) => {
      setCurrentTheme(e.detail);
    };
    const handleSoundChange = (e: CustomEvent<boolean>) => {
      setSoundActive(e.detail);
    };

    window.addEventListener('directdish_theme_change', handleThemeChange as EventListener);
    window.addEventListener('directdish_sound_change', handleSoundChange as EventListener);

    return () => {
      window.removeEventListener('directdish_theme_change', handleThemeChange as EventListener);
      window.removeEventListener('directdish_sound_change', handleSoundChange as EventListener);
    };
  }, []);

  // Route Protection & Role Redirection
  useEffect(() => {
    if (isLoading) return;

    // 1. If not authenticated and not on login page
    if (!user) {
      if (pathname !== '/dashboard/login') {
        router.replace('/dashboard/login');
      }
      return;
    }

    // 2. If KITCHEN role, redirect to Kitchen Display Screen (/kitchen)
    if (user.role === 'KITCHEN') {
      router.replace('/kitchen');
      return;
    }

    // 3. If WAITER role attempts to access manager-only sections
    if (user.role === 'WAITER') {
      const managerOnlyPaths = ['/dashboard/menu', '/dashboard/reports', '/dashboard/settings'];
      if (managerOnlyPaths.some((p) => pathname.startsWith(p))) {
        toast.error('Access restricted to Restaurant Managers and Owners');
        router.replace('/dashboard/orders');
      }
    }
  }, [user, isLoading, pathname, router]);

  // Filter navigation items by active user role
  const allowedNavItems = useMemo(() => {
    if (!user) return [];
    return ALL_NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  }, [user]);

  // Sound Toggle handler
  const handleToggleSound = () => {
    const next = !soundActive;
    setSoundActive(next);
    setSoundEnabled(next);
    if (next) {
      playNotificationChime(0.35);
      toast.success('Audio notifications enabled', { duration: 1500 });
    } else {
      toast.info('Audio notifications muted', { duration: 1500 });
    }
  };

  // Dark Mode Toggle handler
  const handleToggleTheme = () => {
    const next = toggleTheme();
    setCurrentTheme(next);
  };

  // If on login page, render children directly without dashboard shell
  if (pathname === '/dashboard/login') {
    return <>{children}</>;
  }

  // Loading Screen while resolving staff session
  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shadow-soft-lg animate-pulse">
            <UtensilsCrossed className="w-6 h-6" />
          </div>
          <div className="space-y-1 text-center">
            <p className="text-sm font-bold text-foreground">DirectDish Terminal</p>
            <p className="text-xs text-muted-foreground">Authenticating staff session...</p>
          </div>
        </div>
      </div>
    );
  }

  const restaurantName = user.restaurantName || 'DirectDish Dining';
  const roleBadgeConfig = {
    SUPER_ADMIN: { label: 'Super Admin', icon: Shield, class: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20' },
    OWNER: { label: 'Owner', icon: Crown, class: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' },
    MANAGER: { label: 'Manager', icon: Crown, class: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20' },
    WAITER: { label: 'Floor Waiter', icon: ConciergeBell, class: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' },
    KITCHEN: { label: 'Kitchen Chef', icon: ChefHat, class: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20' },
  }[user.role] || { label: user.role, icon: Shield, class: 'bg-muted text-muted-foreground border-border' };

  const RoleIcon = roleBadgeConfig.icon;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row font-sans selection:bg-primary/20">
      {/* ========================================================================= */}
      {/* 1. DESKTOP & TABLET LEFT SIDEBAR                                          */}
      {/* ========================================================================= */}
      <aside className="hidden md:flex flex-col w-64 border-r border-border bg-card/95 backdrop-blur-md flex-shrink-0 z-30 select-none">
        {/* Sidebar Brand Header */}
        <div className="p-4 border-b border-border flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-black shadow-soft-xs flex-shrink-0">
            <UtensilsCrossed className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-sm text-foreground truncate">
                {restaurantName}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md text-[10px] font-bold border ${roleBadgeConfig.class}`}
              >
                <RoleIcon className="w-2.5 h-2.5" />
                {roleBadgeConfig.label}
              </span>
            </div>
          </div>
        </div>

        {/* Sidebar Navigation Items */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <div className="px-3 pb-2 text-[10px] font-black uppercase tracking-wider text-muted-foreground/70">
            Operations
          </div>

          {allowedNavItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`group flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-soft'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 transition-transform group-hover:scale-110 ${
                      isActive ? 'text-primary-foreground' : 'text-muted-foreground group-hover:text-foreground'
                    }`}
                  />
                  <span>{item.name}</span>
                </div>
                {isActive && <ChevronRight className="w-3.5 h-3.5 opacity-80" />}
              </Link>
            );
          })}

          {/* Display tab: History */}
          <div className="pt-4 mt-4 border-t border-border">
            <div className="px-3 pb-2 text-[10px] font-black uppercase tracking-wider text-muted-foreground/70">
              Display
            </div>
            <Link
              href="/dashboard/history"
              className={`group flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                pathname === '/dashboard/history'
                  ? 'bg-primary text-primary-foreground shadow-soft-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
              }`}
            >
              <div className="flex items-center gap-3">
                <History
                  className={`w-4 h-4 transition-transform group-hover:scale-110 ${
                    pathname === '/dashboard/history' ? 'text-primary-foreground' : 'text-primary'
                  }`}
                />
                <span>History</span>
              </div>
              <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4">
                Display
              </Badge>
            </Link>
          </div>
        </nav>

        {/* Sidebar Bottom User Profile Card */}
        <div className="p-3 border-t border-border bg-muted/30">
          <div className="p-2 rounded-xl bg-card border border-border/80 flex items-center justify-between shadow-soft-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar className="w-8 h-8 rounded-lg border border-border">
                <AvatarFallback className="bg-primary/10 text-primary font-black text-xs">
                  {user.name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">{user.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">{user.phone}</p>
              </div>
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => logout()}
              title="Sign Out"
              className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* 2. MAIN CONTENT AREA + TOP BAR                                            */}
      {/* ========================================================================= */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-6">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-md border-b border-border shadow-soft-xs px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-3">
            {/* Left: Mobile Brand / Current View Title */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="md:hidden w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-black text-xs flex-shrink-0">
                <UtensilsCrossed className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-extrabold text-sm sm:text-base text-foreground truncate">
                    {restaurantName}
                  </h1>
                  <span
                    className={`hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${roleBadgeConfig.class}`}
                  >
                    {roleBadgeConfig.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Controls: Realtime Indicator, Sound Toggle, Dark Mode, User Menu */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
              {/* Connection Status Indicator */}
              <ConnectionIndicator
                status={isRealtimeOnline ? 'online' : 'offline'}
                isSocketConnected={isRealtimeOnline}
                showText={false}
              />

              {/* Sound Alert Toggle */}
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleToggleSound}
                      aria-label={soundActive ? 'Mute sound alerts' : 'Enable sound alerts'}
                      className={`h-9 w-9 rounded-xl border transition-all ${
                        soundActive
                          ? 'border-border text-foreground bg-muted/40 hover:bg-muted'
                          : 'border-destructive/30 text-destructive bg-destructive/10 hover:bg-destructive/20'
                      }`}
                    >
                      {soundActive ? (
                        <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-destructive" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p className="text-xs">
                      {soundActive ? 'Sound notifications: ON' : 'Sound notifications: MUTED'}
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              {/* Dark Mode Toggle */}
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleToggleTheme}
                      aria-label="Toggle color theme"
                      className="h-9 w-9 rounded-xl border border-border text-foreground hover:bg-muted transition-all"
                    >
                      {currentTheme === 'dark' ? (
                        <Sun className="w-4 h-4 text-amber-400" />
                      ) : (
                        <Moon className="w-4 h-4 text-slate-700" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p className="text-xs">Switch to {currentTheme === 'dark' ? 'Light' : 'Dark'} mode</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              {/* User Menu Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative h-9 rounded-xl pl-2 pr-2.5 border border-border flex items-center gap-2 hover:bg-muted"
                  >
                    <Avatar className="w-6 h-6 rounded-md">
                      <AvatarFallback className="bg-primary text-primary-foreground text-[10px] font-black">
                        {user.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden sm:inline font-bold text-xs text-foreground max-w-[100px] truncate">
                      {user.name}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 p-1.5 rounded-2xl shadow-soft-lg">
                  <DropdownMenuLabel className="p-2">
                    <div className="flex flex-col space-y-1">
                      <p className="text-xs font-extrabold text-foreground">{user.name}</p>
                      <p className="text-[11px] text-muted-foreground font-mono">{user.phone}</p>
                      <div className="pt-1">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${roleBadgeConfig.class}`}
                        >
                          <RoleIcon className="w-2.5 h-2.5" />
                          Role: {roleBadgeConfig.label}
                        </span>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />

                  <DropdownMenuItem asChild className="rounded-lg text-xs cursor-pointer">
                    <Link href="/dashboard/settings" className="flex items-center gap-2">
                      <Settings className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>Account & Settings</span>
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild className="rounded-lg text-xs cursor-pointer">
                    <Link href="/dashboard/history" className="flex items-center gap-2">
                      <History className="w-3.5 h-3.5 text-primary" />
                      <span>Order History Display</span>
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => logout()}
                    className="rounded-lg text-xs text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* Dashboard Main View Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* ========================================================================= */}
      {/* 3. MOBILE BOTTOM TAB BAR                                                  */}
      {/* ========================================================================= */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-md border-t border-border shadow-soft-lg flex items-center justify-around px-2 py-1.5 safe-area-bottom"
      >
        {allowedNavItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] px-2 py-1 rounded-xl text-[10px] font-bold transition-all ${
                isActive
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                  isActive ? 'bg-primary/10 text-primary scale-105' : 'text-muted-foreground'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="truncate mt-0.5">{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
