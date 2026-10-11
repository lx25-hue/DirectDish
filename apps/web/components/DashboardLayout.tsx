'use client';

import React, { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  UtensilsCrossed,
  ChefHat,
  LayoutGrid,
  BookOpen,
  QrCode,
  BarChart3,
  Settings,
  LogOut,
  Volume2,
  VolumeX,
  Bell,
  Wifi,
  WifiOff,
  Shield,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { soundManager } from '@/lib/sound';

interface DashboardLayoutProps {
  children: ReactNode;
  isSocketConnected?: boolean;
}

export function DashboardLayout({
  children,
  isSocketConnected = true,
}: DashboardLayoutProps) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [isSoundMuted, setIsSoundMuted] = useState(false);
  const [hasAudioUnlocked, setHasAudioUnlocked] = useState(false);

  // Auth Guard: redirect to login if unauthenticated or /kitchen if role is KITCHEN
  useEffect(() => {
    if (!isLoading) {
      if (!user && pathname !== '/dashboard/login') {
        router.push('/dashboard/login');
      } else if (user?.role === 'KITCHEN') {
        router.push('/kitchen');
      }
    }
  }, [isLoading, user, pathname, router]);

  // Audio unlock check
  const handleEnableAudio = async () => {
    const success = await soundManager.unlockAudio();
    if (success) {
      setHasAudioUnlocked(true);
    }
  };

  const navItems = [
    { label: 'Orders', href: '/dashboard/orders', icon: UtensilsCrossed },
    { label: 'Floor', href: '/dashboard/tables', icon: LayoutGrid },
    { label: 'Menu', href: '/dashboard/menu', icon: BookOpen },
    { label: 'Tables / QR', href: '/dashboard/tables/manage', icon: QrCode },
    { label: 'Reports', href: '/dashboard/reports', icon: BarChart3 },
    { label: 'Settings', href: '/dashboard/settings', icon: Settings },
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white">
        <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm text-slate-400">Loading DirectDish Staff Portal...</p>
      </div>
    );
  }

  // Allow login page to render without surrounding dashboard shell
  if (pathname === '/dashboard/login') {
    return <>{children}</>;
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row pb-16 md:pb-0">
      {/* Sidebar for Desktop / Tablet */}
      <aside className="hidden md:flex flex-col w-64 bg-slate-900 border-r border-slate-800 flex-shrink-0">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-600 flex items-center justify-center font-bold text-white shadow-md shadow-orange-600/30">
              DD
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-sm text-white truncate">
                {user.restaurantName || 'DirectDish'}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>{user.role}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-800/80 space-y-1.5">
            <Link
              href="/kitchen"
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-amber-400 hover:bg-amber-500/10 transition border border-amber-500/20"
            >
              <ChefHat className="w-4 h-4 flex-shrink-0" />
              <span>Kitchen KDS Mode</span>
            </Link>

            {user?.role === 'SUPER_ADMIN' && (
              <Link
                href="/admin"
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-purple-400 hover:bg-purple-500/10 transition border border-purple-500/20"
              >
                <Shield className="w-4 h-4 flex-shrink-0" />
                <span>Super Admin</span>
              </Link>
            )}
          </div>
        </nav>

        {/* User Footer */}
        <div className="p-3 border-t border-slate-800 bg-slate-900/50">
          <div className="flex items-center justify-between px-2 py-1.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-200 truncate">{user.name}</p>
              <p className="text-[11px] text-slate-400 font-mono">{user.phone}</p>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="h-14 border-b border-slate-800 bg-slate-900/90 backdrop-blur sticky top-0 z-30 flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <span className="md:hidden font-black text-sm text-orange-500 tracking-tight">
              DirectDish
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 font-medium">
                {user.restaurantName || 'DirectDish'}
              </span>
            </div>
          </div>

          {/* Controls: Audio Unlocking, Socket Indicator, Logout */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Audio Unlock Button for Autoplay */}
            {!hasAudioUnlocked && (
              <button
                onClick={handleEnableAudio}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg bg-orange-600 hover:bg-orange-700 text-white animate-bounce shadow-md shadow-orange-600/30 transition"
                title="Browser blocks auto sound. Tap once to enable order bell."
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Enable Sound</span>
              </button>
            )}

            {/* Mute / Unmute Button */}
            <button
              onClick={() => {
                if (!hasAudioUnlocked) {
                  handleEnableAudio();
                } else {
                  setIsSoundMuted(!isSoundMuted);
                }
              }}
              className={`p-2 rounded-lg text-xs font-medium border transition ${
                isSoundMuted
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
              title={isSoundMuted ? 'Sound muted' : 'Sound active'}
            >
              {isSoundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            {/* Connection Status Indicator */}
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                isSocketConnected
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-400 animate-pulse'
              }`}
            >
              {isSocketConnected ? (
                <>
                  <Wifi className="w-3 h-3" />
                  <span className="hidden sm:inline">Live</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3" />
                  <span className="hidden sm:inline">Polling Fallback</span>
                </>
              )}
            </div>

            <button
              onClick={logout}
              className="md:hidden p-1.5 text-slate-400 hover:text-white"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Red Disconnection Banner */}
        {!isSocketConnected && (
          <div className="bg-rose-600 text-white px-4 py-2 text-xs font-bold flex items-center justify-between gap-2 shadow-md">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 flex-shrink-0 animate-bounce" />
              <span>
                Real-time WebSocket disconnected. Polling fallback is active (refreshing every 5s).
              </span>
            </div>
            <span className="text-[10px] bg-rose-700/80 px-2 py-0.5 rounded font-mono">
              Auto-reconnecting...
            </span>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-x-hidden">{children}</main>
      </div>

      {/* Mobile Bottom Navigation Bar (Phone & small tablet) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-slate-900 border-t border-slate-800 z-40 flex items-center justify-around px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center flex-1 h-full py-1 transition ${
                isActive ? 'text-orange-500' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-semibold">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
