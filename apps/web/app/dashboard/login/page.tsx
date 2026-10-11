'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  UtensilsCrossed,
  Lock,
  Phone,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Sun,
  Moon,
  ChefHat,
  Crown,
  ConciergeBell,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { getInitialTheme, toggleTheme, applyTheme, ThemeMode } from '@/lib/theme';
import { Button } from '@/components/ui/button';

export default function StaffLoginPage() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<ThemeMode>('light');
  const { login, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    const theme = getInitialTheme();
    setCurrentTheme(theme);
    applyTheme(theme);

    const handleThemeChange = (e: CustomEvent<ThemeMode>) => {
      setCurrentTheme(e.detail);
    };
    window.addEventListener('directdish_theme_change', handleThemeChange as EventListener);
    return () => {
      window.removeEventListener('directdish_theme_change', handleThemeChange as EventListener);
    };
  }, []);

  const handleToggleTheme = () => {
    const next = toggleTheme();
    setCurrentTheme(next);
  };

  // If already authenticated, redirect based on role
  useEffect(() => {
    if (user) {
      if (user.role === 'KITCHEN') {
        router.replace('/kitchen');
      } else {
        router.replace('/dashboard/orders');
      }
    }
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone || !password) {
      setErrorMessage('Please enter both your phone number and password');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const result = await login(phone, password);
    setIsSubmitting(false);

    if (result.success) {
      try {
        const stored = localStorage.getItem('directdish_staff_session');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.user?.role === 'KITCHEN') {
            router.replace('/kitchen');
            return;
          }
        }
      } catch {}
      router.replace('/dashboard/orders');
    } else {
      setErrorMessage(result.error || 'Invalid credentials or login failed');
    }
  };

  const handleDemoAutofill = (demoPhone: string, demoRole: string) => {
    setPhone(demoPhone);
    setPassword('Password123!');
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-center items-center px-4 py-8 relative selection:bg-primary/20">
      {/* Top Bar with Dark Mode Toggle */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <Button
          variant="outline"
          size="sm"
          onClick={handleToggleTheme}
          aria-label="Toggle dark mode"
          className="h-10 px-3 rounded-xl border border-border bg-card shadow-soft-xs text-xs font-bold gap-2"
        >
          {currentTheme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-slate-700" />
              <span className="hidden sm:inline">Dark</span>
            </>
          )}
        </Button>
      </div>

      <div className="w-full max-w-md space-y-6">
        {/* Restaurant / Terminal Header Branding */}
        <div className="text-center space-y-2">
          {/* Restaurant Logo Placeholder */}
          <div className="relative inline-flex items-center justify-center mb-1">
            <div className="w-16 h-16 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-2xl shadow-soft-lg ring-4 ring-primary/10">
              <UtensilsCrossed className="w-8 h-8 stroke-[2.2]" />
            </div>
            <div className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-soft-xs ring-2 ring-background">
              <ShieldCheck className="w-3.5 h-3.5" />
            </div>
          </div>

          <h1 className="text-2xl font-black text-foreground tracking-tight">DirectDish Terminal</h1>
          <p className="text-xs text-muted-foreground max-w-xs mx-auto">
            Staff access for real-time dining operations, table orders, menus & kitchen ticketing
          </p>
        </div>

        {/* Login Form Card */}
        <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-soft-lg space-y-5">
          {errorMessage && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-2xl p-3.5 text-xs text-destructive flex items-start gap-2.5 animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-destructive mt-0.5" />
              <span className="font-medium leading-relaxed">{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">
                Staff Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  placeholder="e.g. 9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full bg-background border border-border rounded-xl py-3 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition disabled:opacity-50"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your staff password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full bg-background border border-border rounded-xl py-3 pl-10 pr-11 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition disabled:opacity-50"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="w-9 h-9 flex items-center justify-center text-muted-foreground hover:text-foreground absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg transition"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 rounded-xl text-sm font-bold shadow-soft hover:shadow-soft-md transition flex items-center justify-center gap-2 mt-2"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  <span>Verifying credentials...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Terminal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </form>

          {/* Quick Demo Credentials Autofill */}
          <div className="pt-4 border-t border-border space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">
                Quick Role Autofill
              </span>
              <span className="text-[10px] text-muted-foreground">Demo Accounts</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleDemoAutofill('9999999999', 'OWNER')}
                className="p-2.5 bg-muted/60 hover:bg-muted border border-border rounded-xl text-left transition group active:scale-95"
              >
                <div className="flex items-center gap-1.5 font-bold text-foreground mb-0.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                  <span className="text-[11px] truncate">Owner</span>
                </div>
                <p className="text-[10px] text-muted-foreground truncate">All permissions</p>
              </button>

              <button
                type="button"
                onClick={() => handleDemoAutofill('9876543210', 'MANAGER')}
                className="p-2.5 bg-muted/60 hover:bg-muted border border-border rounded-xl text-left transition group active:scale-95"
              >
                <div className="flex items-center gap-1.5 font-bold text-foreground mb-0.5">
                  <Crown className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                  <span className="text-[11px] truncate">Manager</span>
                </div>
                <p className="text-[10px] text-muted-foreground truncate">Full terminal access</p>
              </button>

              <button
                type="button"
                onClick={() => handleDemoAutofill('9876543212', 'WAITER')}
                className="p-2.5 bg-muted/60 hover:bg-muted border border-border rounded-xl text-left transition group active:scale-95"
              >
                <div className="flex items-center gap-1.5 font-bold text-foreground mb-0.5">
                  <ConciergeBell className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                  <span className="text-[11px] truncate">Waiter</span>
                </div>
                <p className="text-[10px] text-muted-foreground truncate">Orders & Tables</p>
              </button>

              <button
                type="button"
                onClick={() => handleDemoAutofill('9876543211', 'KITCHEN')}
                className="p-2.5 bg-muted/60 hover:bg-muted border border-border rounded-xl text-left transition group active:scale-95"
              >
                <div className="flex items-center gap-1.5 font-bold text-foreground mb-0.5">
                  <ChefHat className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
                  <span className="text-[11px] truncate">Kitchen</span>
                </div>
                <p className="text-[10px] text-muted-foreground truncate">Auto redirects to KDS</p>
              </button>
            </div>
          </div>
        </div>

        {/* Security Footer Notice */}
        <div className="text-center text-xs text-muted-foreground flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>Role-enforced · Tenant-isolated · JWT session protected</span>
        </div>
      </div>
    </div>
  );
}
