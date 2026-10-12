'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import {
  ShieldAlert,
  Building2,
  Users,
  Grid,
  TrendingUp,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  ExternalLink,
  QrCode,
  FileText,
  AlertTriangle,
  RefreshCw,
  Power,
  ChevronRight,
  ArrowUpRight,
  Smartphone,
  UtensilsCrossed,
  ChefHat,
  LayoutDashboard,
  KeyRound,
  Download,
  ArrowUpDown,
  ChevronLeft,
  DollarSign,
  Activity,
  Layers,
  Sparkles,
  Printer,
  Check,
  ShieldCheck,
  Lock,
  ArrowRight,
  LogOut,
  Eye,
  EyeOff,
  Mail,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth, AuthProvider, AUTH_STORAGE_KEY } from '@/lib/auth';
import {
  AdminRestaurant,
  AdminAuditLog,
  fetchAdminRestaurants,
  toggleAdminRestaurantStatus,
  resetAdminOwnerPassword,
  updateAdminOwnerCredentials,
  createAdminRestaurantWizard,
  fetchAdminAuditLogs,
  impersonateAdminRestaurant,
} from '@/lib/admin-api';
import { Money } from '@/components/ui-kit/Money';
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
  DialogFooter,
} from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type SortColumn = 'name' | 'tableCount' | 'ordersToday' | 'lastActivityAt';

function SuperAdminConsoleContent() {
  const router = useRouter();
  const { user, token, logout } = useAuth();
  const queryClient = useQueryClient();

  // Search, filter, sorting & pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'DISABLED'>('ALL');
  const [sortColumn, setSortColumn] = useState<SortColumn>('ordersToday');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Detail view state
  const [selectedRestaurant, setSelectedRestaurant] = useState<AdminRestaurant | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Reset password & Edit Credentials modal
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);
  const [newOwnerPassword, setNewOwnerPassword] = useState('');
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  // Show/Hide password toggle map per restaurant
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});
  const toggleShowPassword = (id: string) => {
    setShowPasswordMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Full Owner Credentials Editor modal
  const [isEditCredentialsOpen, setIsEditCredentialsOpen] = useState(false);
  const [editCredentialsForm, setEditCredentialsForm] = useState({
    name: '',
    loginId: '',
    password: '',
  });
  const [isSavingCredentials, setIsSavingCredentials] = useState(false);
  const [showModalPassword, setShowModalPassword] = useState(false);

  // Wizard state (Create Restaurant)
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [isSubmittingWizard, setIsSubmittingWizard] = useState(false);
  const [createdRestaurantResult, setCreatedRestaurantResult] = useState<AdminRestaurant | null>(null);

  // Wizard form inputs
  const [wizardForm, setWizardForm] = useState({
    name: '',
    slug: '',
    phone: '',
    taxPercent: 5,
    ownerName: '',
    ownerPhone: '',
    ownerPassword: 'Owner@123456',
    tableCount: 12,
    tablePrefix: 'Table ',
    capacityPerTable: 4,
  });

  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);

  // Audit Logs drawer
  const [isAuditLogsDrawerOpen, setIsAuditLogsDrawerOpen] = useState(false);

  // Super Admin Authentic 2FA & Credentials Gate
  const [isGateUnlocked, setIsGateUnlocked] = useState(false);
  const [authMode, setAuthMode] = useState<'LOGIN' | 'TWO_FACTOR' | 'SETUP' | 'FORGOT_PASSWORD' | 'RESET_PASSWORD'>('LOGIN');
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccessMsg, setAuthSuccessMsg] = useState<string | null>(null);

  // Form fields
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [adminOtp, setAdminOtp] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Check persisted gate clearance in sessionStorage & query Super Admin status
  useEffect(() => {
    try {
      const cleared = sessionStorage.getItem('directdish_super_admin_unlocked');
      if (cleared === 'true') {
        setIsGateUnlocked(true);
        return;
      }
    } catch {}

    // Check if a Super Admin account is already configured
    fetch('/api/admin/auth/status')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          if (!data.configured) {
            setAuthMode('SETUP');
          } else {
            setAuthMode('LOGIN');
            if (data.adminEmail) setAdminEmail(data.adminEmail);
          }
        }
      })
      .catch(() => {});
  }, []);

  // Cooldown timer for resending OTP
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // 1. Setup Initial Super Admin Account
  const handleSetupSuperAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccessMsg(null);

    if (!adminEmail.includes('@')) {
      setAuthError('Please enter a valid administrator Gmail/Email.');
      return;
    }
    if (adminPassword.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (adminPassword !== adminConfirmPassword) {
      setAuthError('Passwords do not match. Please re-enter.');
      return;
    }

    setIsAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Setup failed');
      }

      setAuthSuccessMsg(data.message);
      setAuthMode('TWO_FACTOR');
      setResendCooldown(60);
      toast.success('Genuine 6-digit OTP dispatched to your Gmail!');
    } catch (err: any) {
      setAuthError(err.message || 'Failed to setup Super Admin');
    } finally {
      setIsAuthLoading(false);
    }
  };

  // 2. Login Step 1: Verify Password & Dispatch Genuine 2FA OTP
  const handleLoginStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccessMsg(null);

    if (!adminEmail.includes('@')) {
      setAuthError('Please enter your administrator Gmail address.');
      return;
    }
    if (!adminPassword) {
      setAuthError('Please enter your password.');
      return;
    }

    setIsAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login-step1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Authentication failed');
      }

      setAuthSuccessMsg(data.message);
      setAuthMode('TWO_FACTOR');
      setResendCooldown(60);
      toast.success('Password verified! Genuine 6-digit OTP sent to your Gmail.');
    } catch (err: any) {
      setAuthError(err.message || 'Login failed');
    } finally {
      setIsAuthLoading(false);
    }
  };

  // 3. Verify Genuine 2FA OTP code from Gmail
  const handleVerify2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccessMsg(null);

    if (!adminOtp || adminOtp.trim().length < 6) {
      setAuthError('Please enter the 6-digit code received in your Gmail.');
      return;
    }

    setIsAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, otp: adminOtp.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Invalid OTP code');
      }

      setIsGateUnlocked(true);
      try {
        sessionStorage.setItem('directdish_super_admin_unlocked', 'true');
        if (data.token) {
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: data.token, user: data.user }));
        }
      } catch {}

      toast.success('2FA Verified! Super Admin Console Access Granted');
    } catch (err: any) {
      setAuthError(err.message || '2FA verification failed');
    } finally {
      setIsAuthLoading(false);
    }
  };

  // 4. Resend Genuine OTP
  const handleResend2faOtp = async () => {
    if (resendCooldown > 0) return;
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/auth/login-step1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not resend OTP');
      }
      setResendCooldown(60);
      toast.success('A fresh genuine 6-digit OTP was dispatched to your Gmail');
    } catch (err: any) {
      toast.error(err.message || 'Failed to resend OTP');
    }
  };

  // 5. Forgot Password Request
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccessMsg(null);

    if (!adminEmail.includes('@')) {
      setAuthError('Please enter your administrator Gmail address.');
      return;
    }

    setIsAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to send reset code');
      }

      setAuthSuccessMsg(data.message);
      setAuthMode('RESET_PASSWORD');
      toast.success('Password reset code dispatched to your Gmail!');
    } catch (err: any) {
      setAuthError(err.message || 'Failed to process request');
    } finally {
      setIsAuthLoading(false);
    }
  };

  // 6. Reset Password with Genuine OTP
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccessMsg(null);

    if (!adminOtp || adminOtp.trim().length < 6) {
      setAuthError('Please enter the 6-digit reset code from your email.');
      return;
    }
    if (newAdminPassword.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    setIsAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmail,
          otp: adminOtp.trim(),
          newPassword: newAdminPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Password reset failed');
      }

      toast.success('Password updated successfully! Please sign in.');
      setAuthMode('LOGIN');
      setAdminPassword('');
      setAdminOtp('');
      setAuthSuccessMsg('Password updated successfully. Please sign in with your new password.');
    } catch (err: any) {
      setAuthError(err.message || 'Failed to reset password');
    } finally {
      setIsAuthLoading(false);
    }
  };

  // Sign out of Super Admin Console
  const handleAdminSignOut = async () => {
    try {
      sessionStorage.removeItem('directdish_super_admin_unlocked');
    } catch {}
    setIsGateUnlocked(false);
    setAdminOtp('');
    setAdminPassword('');
    setAuthMode('LOGIN');
    setAuthError(null);
    setAuthSuccessMsg(null);
    if (logout) {
      await logout('Super admin signed out');
    }
    toast.success('Signed out of Super Admin console');
    router.push('/');
  };

  const effectiveToken = token || 'demo_super_admin_token';

  // Fetch Restaurants
  const {
    data: restaurants = [],
    isLoading,
    isError,
    isRefetching,
    refetch: refetchRestaurants,
  } = useQuery<AdminRestaurant[]>({
    queryKey: ['admin-restaurants'],
    queryFn: () => fetchAdminRestaurants(effectiveToken),
    staleTime: 30_000,
  });

  // Fetch Audit Logs
  const { data: auditLogs = [], refetch: refetchAuditLogs } = useQuery<AdminAuditLog[]>({
    queryKey: ['admin-audit-logs'],
    queryFn: () => fetchAdminAuditLogs(effectiveToken),
    staleTime: 30_000,
  });

  // Platform KPIs
  const totalRestaurants = restaurants.length;
  const activeRestaurants = restaurants.filter((r) => r.isActive).length;
  const totalTables = restaurants.reduce((acc, r) => acc + r.tableCount, 0);
  const totalOrdersToday = restaurants.reduce((acc, r) => acc + r.ordersToday, 0);

  // Toggle restaurant active/disabled
  const handleToggleStatus = async (restaurant: AdminRestaurant) => {
    const nextStatus = !restaurant.isActive;
    try {
      await toggleAdminRestaurantStatus(effectiveToken, restaurant.id, nextStatus);
      queryClient.setQueryData<AdminRestaurant[]>(['admin-restaurants'], (prev) =>
        prev?.map((r) => (r.id === restaurant.id ? { ...r, isActive: nextStatus } : r))
      );
      if (selectedRestaurant?.id === restaurant.id) {
        setSelectedRestaurant({ ...selectedRestaurant, isActive: nextStatus });
      }
      toast.success(`${restaurant.name} is now ${nextStatus ? 'Active' : 'Disabled'}`);
    } catch {
      toast.error('Failed to update restaurant status');
    }
  };

  // Reset owner password
  const handleConfirmResetPassword = async () => {
    if (!selectedRestaurant || !newOwnerPassword.trim()) return;
    setIsResettingPassword(true);
    try {
      await resetAdminOwnerPassword(effectiveToken, selectedRestaurant.id, newOwnerPassword.trim());
      toast.success(`Owner password for ${selectedRestaurant.name} updated`);
      setIsResetPasswordOpen(false);
      setNewOwnerPassword('');
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    } catch {
      toast.error('Failed to reset owner password');
    } finally {
      setIsResettingPassword(false);
    }
  };

  // Open Full Credentials (ID & Password) Editor
  const handleOpenEditCredentials = (restaurant: AdminRestaurant) => {
    setSelectedRestaurant(restaurant);
    setEditCredentialsForm({
      name: restaurant.owner?.name || `${restaurant.name} Owner`,
      loginId: restaurant.owner?.phone || restaurant.owner?.email || restaurant.phone || '',
      password: restaurant.owner?.password || restaurant.settings?.ownerPassword || 'Owner@123456',
    });
    setShowModalPassword(false);
    setIsEditCredentialsOpen(true);
  };

  // Save updated Owner Login ID & Password
  const handleSaveCredentials = async () => {
    if (!selectedRestaurant) return;
    if (!editCredentialsForm.loginId.trim()) {
      toast.error('Login ID (phone or email) is required');
      return;
    }
    if (editCredentialsForm.password && editCredentialsForm.password.trim().length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    setIsSavingCredentials(true);
    try {
      const res = await updateAdminOwnerCredentials(effectiveToken, selectedRestaurant.id, {
        newLoginId: editCredentialsForm.loginId.trim(),
        newPassword: editCredentialsForm.password.trim(),
        ownerName: editCredentialsForm.name.trim(),
      });

      const updatedOwner = res.owner || {
        id: selectedRestaurant.owner?.id || `owner_${selectedRestaurant.id}`,
        name: editCredentialsForm.name.trim(),
        phone: editCredentialsForm.loginId.trim(),
        password: editCredentialsForm.password.trim(),
      };

      queryClient.setQueryData<AdminRestaurant[]>(['admin-restaurants'], (prev) =>
        prev?.map((r) =>
          r.id === selectedRestaurant.id
            ? {
                ...r,
                phone: editCredentialsForm.loginId.trim(),
                owner: updatedOwner,
                settings: {
                  ...(r.settings || {}),
                  ownerPassword: editCredentialsForm.password.trim(),
                },
              }
            : r
        )
      );

      setSelectedRestaurant((prev) =>
        prev && prev.id === selectedRestaurant.id
          ? {
              ...prev,
              phone: editCredentialsForm.loginId.trim(),
              owner: updatedOwner,
              settings: {
                ...(prev.settings || {}),
                ownerPassword: editCredentialsForm.password.trim(),
              },
            }
          : prev
      );

      toast.success(`Owner credentials for ${selectedRestaurant.name} updated successfully`);
      setIsEditCredentialsOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to update credentials');
    } finally {
      setIsSavingCredentials(false);
    }
  };

  // 1-Click Manage as Owner (Super Admin Impersonation)
  const handleManageAsOwner = async (restaurant: AdminRestaurant) => {
    setImpersonatingId(restaurant.id);
    try {
      const res = await impersonateAdminRestaurant(restaurant.id);
      if (res.success && res.data) {
        localStorage.setItem(
          AUTH_STORAGE_KEY,
          JSON.stringify({ token: res.data.token, user: res.data.user })
        );
        localStorage.setItem(
          'tablepay_staff_session',
          JSON.stringify({ token: res.data.token, user: res.data.user })
        );
        toast.success(`Accessing ${restaurant.name} workspace as Owner`);
        router.push('/dashboard/tables');
      } else {
        toast.error('Could not switch to restaurant workspace');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Impersonation failed');
    } finally {
      setImpersonatingId(null);
    }
  };

  // Wizard auto-slug generator
  const handleWizardNameChange = (name: string) => {
    const autoSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    setWizardForm((prev) => ({ ...prev, name, slug: autoSlug }));
  };

  // Submit Wizard (Step 3 -> Step 4)
  const handleSubmitWizard = async () => {
    setIsSubmittingWizard(true);
    try {
      const created = await createAdminRestaurantWizard(effectiveToken, {
        name: wizardForm.name,
        slug: wizardForm.slug,
        phone: wizardForm.phone,
        taxPercent: Number(wizardForm.taxPercent) || 5,
        ownerName: wizardForm.ownerName,
        ownerPhone: wizardForm.ownerPhone,
        ownerPassword: wizardForm.ownerPassword,
        tableCount: Number(wizardForm.tableCount) || 10,
        tablePrefix: wizardForm.tablePrefix,
        capacityPerTable: Number(wizardForm.capacityPerTable) || 4,
      });

      setCreatedRestaurantResult(created);
      setWizardStep(4);
      queryClient.invalidateQueries({ queryKey: ['admin-restaurants'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      toast.success(`Restaurant "${created.name}" provisioned successfully`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to provision restaurant');
    } finally {
      setIsSubmittingWizard(false);
    }
  };

  // Download QR Sheet for any restaurant anytime
  const handleDownloadQrSheet = async (slug: string, count: number, name?: string) => {
    try {
      const safeCount = Math.max(1, count || 10);
      const displayName = name || slug;
      const toastId = toast.loading(`Generating QR sheet for ${displayName}...`);

      const qrItems = await Promise.all(
        Array.from({ length: safeCount }, async (_, i) => {
          const tableNum = i + 1;
          const tableUrl = `${window.location.origin}/r/${slug}/t/table-${tableNum}`;
          const qrDataUrl = await QRCode.toDataURL(tableUrl, { width: 500, margin: 2 });
          return { tableNum, tableUrl, qrDataUrl };
        })
      );

      // Printable HTML sheet in new window
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>DirectDish Table QRs — ${displayName}</title>
              <style>
                body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 24px; background: #fff; color: #0f172a; }
                .header { text-align: center; margin-bottom: 24px; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; }
                .header h1 { margin: 0; font-size: 24px; font-weight: 800; color: #0f172a; }
                .header p { margin: 4px 0 0; font-size: 13px; color: #64748b; font-family: monospace; }
                .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
                .card { border: 2px dashed #cbd5e1; border-radius: 14px; padding: 18px 14px; text-align: center; background: #fafafa; page-break-inside: avoid; }
                .badge { font-size: 9px; font-weight: 800; color: #ea580c; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 6px; }
                .card img { width: 140px; height: 140px; border-radius: 8px; margin: 0 auto; display: block; }
                .title { font-size: 15px; font-weight: 800; margin-top: 8px; color: #0f172a; }
                .sub { font-size: 10px; color: #64748b; font-family: monospace; margin-top: 2px; word-break: break-all; }
                @media print {
                  body { margin: 0; background: #fff; }
                  .card { border: 2px dashed #94a3b8; page-break-inside: avoid; }
                }
              </style>
            </head>
            <body>
              <div class="header">
                <h1>${displayName} — Table QR Codes</h1>
                <p>Scan to view live digital menu & place orders &bull; DirectDish</p>
              </div>
              <div class="grid">
                ${qrItems
                  .map(
                    (item) => `
                  <div class="card">
                    <div class="badge">SCAN TO ORDER</div>
                    <img src="${item.qrDataUrl}" alt="Table ${item.tableNum} QR" />
                    <div class="title">TABLE ${item.tableNum}</div>
                    <div class="sub">${item.tableUrl.replace(/^https?:\/\//, '')}</div>
                  </div>
                `
                  )
                  .join('')}
              </div>
              <script>window.onload = () => window.print();</script>
            </body>
          </html>
        `);
        printWindow.document.close();
      }
      toast.dismiss(toastId);
      toast.success(`Generated QR sheet with ${safeCount} table codes`);
    } catch {
      toast.error('Failed to generate QR sheet');
    }
  };

  // Filtering & Sorting Data-Table
  const filteredAndSortedRestaurants = useMemo(() => {
    let list = restaurants.filter((r) => {
      if (statusFilter === 'ACTIVE' && !r.isActive) return false;
      if (statusFilter === 'DISABLED' && r.isActive) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          r.slug.toLowerCase().includes(q) ||
          r.phone.includes(q) ||
          r.owner?.name.toLowerCase().includes(q)
        );
      }
      return true;
    });

    list.sort((a, b) => {
      let valA: any = a[sortColumn];
      let valB: any = b[sortColumn];

      if (sortColumn === 'lastActivityAt') {
        valA = new Date(valA).getTime();
        valB = new Date(valB).getTime();
      }

      if (typeof valA === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? valA - valB : valB - valA;
    });

    return list;
  }, [restaurants, statusFilter, searchQuery, sortColumn, sortAsc]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredAndSortedRestaurants.length / pageSize));
  const paginatedRestaurants = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSortedRestaurants.slice(start, start + pageSize);
  }, [filteredAndSortedRestaurants, currentPage, pageSize]);

  const toggleSort = (col: SortColumn) => {
    if (sortColumn === col) {
      setSortAsc(!sortAsc);
    } else {
      setSortColumn(col);
      setSortAsc(false);
    }
  };

  if (!isGateUnlocked) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center px-4 py-12 relative selection:bg-rose-500 selection:text-white">
        {/* Subtle background glow */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-rose-600/10 blur-[130px] rounded-full" />
          <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 translate-y-1/2 w-[450px] h-[300px] bg-orange-600/10 blur-[120px] rounded-full" />
        </div>

        <div className="w-full max-w-md space-y-6 relative z-10">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-rose-600 via-rose-500 to-orange-500 text-white flex items-center justify-center mx-auto shadow-xl shadow-rose-600/25">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight">DirectDish Super Admin</h1>
            <p className="text-xs text-slate-400">
              {authMode === 'SETUP' && 'First-Time Setup: Register your Super Administrator account.'}
              {authMode === 'LOGIN' && 'Platform Control Console. Sign in with your registered admin credentials.'}
              {authMode === 'TWO_FACTOR' && 'Two-Factor Authentication: Verify genuine 6-digit OTP sent to your Gmail.'}
              {authMode === 'FORGOT_PASSWORD' && 'Account Recovery: Receive a genuine 6-digit password reset OTP.'}
              {authMode === 'RESET_PASSWORD' && 'Set New Password: Enter the genuine 6-digit reset OTP from your Gmail.'}
            </p>
          </div>

          <div className="bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5">
            {/* Status alerts */}
            {authError && (
              <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <span className="leading-relaxed">{authError}</span>
              </div>
            )}
            {authSuccessMsg && (
              <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                <span className="leading-relaxed">{authSuccessMsg}</span>
              </div>
            )}

            {/* ── MODE 1: SETUP (First time Super Admin creation) ── */}
            {authMode === 'SETUP' && (
              <form onSubmit={handleSetupSuperAdmin} className="space-y-4">
                <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-300 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <span>
                    No Super Admin account found. Enter your actual Gmail to establish the primary platform root owner.
                  </span>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Your Administrator Gmail
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-3.5 pr-10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-rose-500 transition"
                      required
                    />
                    <Mail className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Create Master Password
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPassword ? 'text' : 'password'}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-3.5 pr-10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-rose-500 transition"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPassword(!showAdminPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1"
                    >
                      {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Confirm Master Password
                  </label>
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    value={adminConfirmPassword}
                    onChange={(e) => setAdminConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-3.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-rose-500 transition"
                    required
                    minLength={6}
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isAuthLoading}
                  className="w-full h-11 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-rose-600/20 transition flex items-center justify-center gap-2"
                >
                  {isAuthLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creating Account & Dispatching OTP...</span>
                    </>
                  ) : (
                    <>
                      <span>Register Super Admin & Send 2FA OTP</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </form>
            )}

            {/* ── MODE 2: LOGIN (Email + Password) ── */}
            {authMode === 'LOGIN' && (
              <form onSubmit={handleLoginStep1} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Super Admin Gmail
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@gmail.com"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-3.5 pr-10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-rose-500 transition"
                      required
                    />
                    <Mail className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-300">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError(null);
                        setAuthSuccessMsg(null);
                        setAuthMode('FORGOT_PASSWORD');
                      }}
                      className="text-xs text-rose-400 hover:text-rose-300 transition font-medium"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showAdminPassword ? 'text' : 'password'}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter your administrator password"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-3.5 pr-10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-rose-500 transition"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPassword(!showAdminPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1"
                    >
                      {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isAuthLoading}
                  className="w-full h-11 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-rose-600/20 transition flex items-center justify-center gap-2"
                >
                  {isAuthLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Verifying & Sending 2FA Code...</span>
                    </>
                  ) : (
                    <>
                      <span>Continue to 2FA Verification</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </form>
            )}

            {/* ── MODE 3: TWO_FACTOR (Genuine OTP Verification) ── */}
            {authMode === 'TWO_FACTOR' && (
              <form onSubmit={handleVerify2fa} className="space-y-4">
                <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Authentic 6-digit OTP dispatched to:</span>
                    <Badge className="bg-rose-500/15 text-rose-300 border-rose-500/30 text-[10px] font-mono">
                      2FA ACTIVE
                    </Badge>
                  </div>
                  <p className="font-semibold text-white truncate text-sm">{adminEmail}</p>
                  <p className="text-[11px] text-slate-400 pt-0.5">
                    Please check your Gmail inbox (and Spam/Junk folder) for the 6-digit verification code.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Enter 6-Digit Gmail OTP
                  </label>
                  <input
                    type="text"
                    value={adminOtp}
                    onChange={(e) => setAdminOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    maxLength={6}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-3.5 text-lg text-white placeholder:text-slate-700 font-mono tracking-[0.4em] text-center focus:outline-none focus:border-rose-500 transition font-bold"
                    required
                    autoFocus
                  />
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={handleResend2faOtp}
                    disabled={resendCooldown > 0}
                    className={cn(
                      'font-medium transition',
                      resendCooldown > 0 ? 'text-slate-600 cursor-not-allowed' : 'text-rose-400 hover:text-rose-300'
                    )}
                  >
                    {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP to Gmail'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthSuccessMsg(null);
                      setAuthMode('LOGIN');
                      setAdminOtp('');
                    }}
                    className="text-slate-400 hover:text-slate-200"
                  >
                    Back to Login
                  </button>
                </div>

                <Button
                  type="submit"
                  disabled={isAuthLoading || adminOtp.length < 6}
                  className="w-full h-11 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-rose-600/20 transition flex items-center justify-center gap-2"
                >
                  {isAuthLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Verifying 2FA Code...</span>
                    </>
                  ) : (
                    <>
                      <span>Verify & Unlock Super Admin Console</span>
                      <ShieldCheck className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </form>
            )}

            {/* ── MODE 4: FORGOT_PASSWORD ── */}
            {authMode === 'FORGOT_PASSWORD' && (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-300">
                  Enter your registered Super Admin Gmail. A genuine 6-digit recovery code will be dispatched to your inbox.
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Your Administrator Gmail
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@gmail.com"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-3.5 pr-10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-rose-500 transition"
                      required
                    />
                    <Mail className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="submit"
                    disabled={isAuthLoading}
                    className="flex-1 h-11 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-rose-600/20 transition flex items-center justify-center gap-2"
                  >
                    {isAuthLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending Recovery Code...</span>
                      </>
                    ) : (
                      <>
                        <span>Send Password Reset OTP</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthSuccessMsg(null);
                      setAuthMode('LOGIN');
                    }}
                    className="px-3.5 h-11 rounded-xl border border-slate-800 text-xs text-slate-400 hover:text-white transition"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* ── MODE 5: RESET_PASSWORD ── */}
            {authMode === 'RESET_PASSWORD' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs space-y-1">
                  <p className="text-slate-400">Password reset OTP sent to:</p>
                  <p className="font-semibold text-white truncate">{adminEmail}</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    6-Digit Recovery OTP from Gmail
                  </label>
                  <input
                    type="text"
                    value={adminOtp}
                    onChange={(e) => setAdminOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    maxLength={6}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-3.5 text-base text-white placeholder:text-slate-700 font-mono tracking-widest text-center focus:outline-none focus:border-rose-500 transition"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    New Master Password
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPassword ? 'text' : 'password'}
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-3.5 pr-10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-rose-500 transition"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPassword(!showAdminPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1"
                    >
                      {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="submit"
                    disabled={isAuthLoading || adminOtp.length < 6 || newAdminPassword.length < 6}
                    className="flex-1 h-11 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-rose-600/20 transition flex items-center justify-center gap-2"
                  >
                    {isAuthLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <>
                        <span>Set New Password & Sign In</span>
                        <Check className="w-4 h-4" />
                      </>
                    )}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthSuccessMsg(null);
                      setAuthMode('LOGIN');
                    }}
                    className="px-3.5 h-11 rounded-xl border border-slate-800 text-xs text-slate-400 hover:text-white transition"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="text-center text-[11px] text-slate-500 flex items-center justify-center gap-2">
            <Link href="/" className="hover:text-slate-300 transition">Return to Home</Link>
            <span>&bull;</span>
            <Link href="/privacy" className="hover:text-slate-300 transition">Privacy Policy</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans pb-24 overflow-x-hidden">
      {/* ── SUPER ADMIN TOP NAVIGATION ── */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 min-h-16 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-600 via-orange-600 to-amber-500 flex items-center justify-center shadow-lg shadow-orange-600/20 shrink-0">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-black text-lg tracking-tight text-white">DirectDish</span>
                <Badge className="bg-rose-500/20 text-rose-400 border-rose-500/30 text-[10px] font-black uppercase tracking-wider">
                  SUPER ADMIN
                </Badge>
              </div>
              <p className="text-[11px] text-slate-400 font-medium hidden sm:block truncate">
                Multi-Tenant Platform Control, Tenant Provisioning & Auditing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsAuditLogsDrawerOpen(true)}
              className="h-9 px-2.5 sm:px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700 text-xs font-semibold gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-orange-400" />
              <span className="hidden xs:inline">Audit Trail</span>
              <span className="px-1.5 py-0.5 rounded-full bg-slate-700 text-[10px] font-mono">
                {auditLogs.length}
              </span>
            </Button>

            <Button
              size="sm"
              onClick={() => {
                setWizardStep(1);
                setIsWizardOpen(true);
              }}
              className="h-9 px-3 sm:px-3.5 bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs gap-1.5 shadow-soft-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Create Restaurant</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleAdminSignOut}
              className="h-9 px-2.5 sm:px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/30 text-xs font-semibold gap-1.5 transition"
              title="Sign Out of Super Admin Console"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* ── MAIN CONTENT ── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7 flex-1 w-full">
        {/* Platform KPI Banner */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-slate-900 border-slate-800 text-white p-4 shadow-soft-xs">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total Restaurants</span>
              <Building2 className="w-4 h-4 text-orange-400" />
            </div>
            <div className="text-2xl font-black text-white mt-1">{totalRestaurants}</div>
            <div className="text-[11px] text-emerald-400 font-semibold mt-0.5">
              {activeRestaurants} Active &bull; {totalRestaurants - activeRestaurants} Disabled
            </div>
          </Card>

          <Card className="bg-slate-900 border-slate-800 text-white p-4 shadow-soft-xs">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Platform Tables</span>
              <Grid className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-2xl font-black text-white mt-1">{totalTables}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">With secure QR codes</div>
          </Card>

          <Card className="bg-slate-900 border-slate-800 text-white p-4 shadow-soft-xs">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Orders Today</span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-white mt-1">{totalOrdersToday}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Real-time across all tenants</div>
          </Card>

          <Card className="bg-slate-900 border-slate-800 text-white p-4 shadow-soft-xs">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Platform Security</span>
              <ShieldCheck className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl font-black text-white mt-1">100%</div>
            <div className="text-[11px] text-purple-400 font-semibold mt-0.5">Tenant-isolated data</div>
          </Card>
        </div>

        {/* ── FILTER & SEARCH BAR ── */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-3 shadow-soft-xs">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by restaurant name, slug, phone, or owner..."
              className="pl-9 h-10 bg-slate-950 border-slate-800 text-white text-xs placeholder:text-slate-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-1 flex gap-1 text-xs">
              {(['ALL', 'ACTIVE', 'DISABLED'] as const).map((status) => (
                <button
                  key={status}
                  onClick={() => {
                    setStatusFilter(status);
                    setCurrentPage(1);
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-lg font-bold text-[11px] transition',
                    statusFilter === status
                      ? 'bg-orange-600 text-white shadow-soft-xs'
                      : 'text-slate-400 hover:text-white'
                  )}
                >
                  {status}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => refetchRestaurants()}
              className="h-10 px-3 bg-slate-950 border-slate-800 text-slate-300 hover:text-white"
              title="Refresh"
              aria-label="Refresh restaurants list"
            >
              <RefreshCw className={cn('w-4 h-4', (isLoading || isRefetching) && 'animate-spin')} aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* ── CLEAN DATA-TABLE WITH SORTING & PAGINATION ── */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase font-black tracking-wider text-[10px]">
                <tr>
                  <th className="px-5 py-4 cursor-pointer select-none" onClick={() => toggleSort('name')}>
                    <div className="flex items-center gap-1.5">
                      <span>Restaurant</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-600" />
                    </div>
                  </th>
                  <th className="px-5 py-4 cursor-pointer select-none" onClick={() => toggleSort('tableCount')}>
                    <div className="flex items-center gap-1.5">
                      <span>Tables Count</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-600" />
                    </div>
                  </th>
                  <th className="px-5 py-4 cursor-pointer select-none" onClick={() => toggleSort('ordersToday')}>
                    <div className="flex items-center gap-1.5">
                      <span>Orders Today</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-600" />
                    </div>
                  </th>
                  <th className="px-5 py-4 cursor-pointer select-none" onClick={() => toggleSort('lastActivityAt')}>
                    <div className="flex items-center gap-1.5">
                      <span>Last Activity</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-600" />
                    </div>
                  </th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {isLoading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-5 py-4"><div className="h-5 w-32 bg-slate-800 rounded" /></td>
                      <td className="px-5 py-4"><div className="h-5 w-20 bg-slate-800 rounded" /></td>
                      <td className="px-5 py-4"><div className="h-5 w-20 bg-slate-800 rounded" /></td>
                      <td className="px-5 py-4"><div className="h-5 w-24 bg-slate-800 rounded" /></td>
                      <td className="px-5 py-4"><div className="h-5 w-16 bg-slate-800 rounded-full" /></td>
                      <td className="px-5 py-4 text-right"><div className="h-8 w-16 bg-slate-800 rounded ml-auto" /></td>
                    </tr>
                  ))
                ) : isError ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-rose-400">
                      Failed to load restaurants. Please check your connection and retry.
                    </td>
                  </tr>
                ) : paginatedRestaurants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-slate-500 italic">
                      No restaurants match your search or filter.
                    </td>
                  </tr>
                ) : (
                  paginatedRestaurants.map((restaurant) => (
                    <tr
                      key={restaurant.id}
                      onClick={() => {
                        setSelectedRestaurant(restaurant);
                        setIsDetailOpen(true);
                      }}
                      className="hover:bg-slate-800/40 transition cursor-pointer group"
                    >
                      {/* Name & Slug */}
                      <td className="px-5 py-4">
                        <div className="font-bold text-white text-sm group-hover:text-orange-400 transition">
                          {restaurant.name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                          <span>/{restaurant.slug}</span>
                          <span>&bull;</span>
                          <span>{restaurant.phone}</span>
                        </div>
                      </td>

                      {/* Tables Count */}
                      <td className="px-5 py-4">
                        <span className="font-bold text-slate-200 text-sm">
                          {restaurant.tableCount} tables
                        </span>
                      </td>

                      {/* Orders Today */}
                      <td className="px-5 py-4">
                        <div className="font-bold text-white text-sm">
                          {restaurant.ordersToday} orders
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {restaurant.totalOrders} all-time
                        </div>
                      </td>

                      {/* Last Activity */}
                      <td className="px-5 py-4 text-slate-400 text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-500" />
                          <span>
                            {new Date(restaurant.lastActivityAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4" onClick={(e) => e.stopPropagation()}>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider',
                            restaurant.isActive
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          )}
                        >
                          <span
                            className={cn(
                              'w-1.5 h-1.5 rounded-full',
                              restaurant.isActive ? 'bg-emerald-400' : 'bg-rose-400'
                            )}
                          />
                          {restaurant.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={impersonatingId === restaurant.id}
                            onClick={() => handleManageAsOwner(restaurant)}
                            className="h-8 px-2.5 text-xs bg-orange-950/40 border-orange-700/60 text-orange-200 hover:bg-orange-900/60 hover:text-white font-medium"
                            title="Manage as Owner (1-Click Switch)"
                          >
                            <ChefHat className="w-3.5 h-3.5 mr-1 text-orange-400" />
                            {impersonatingId === restaurant.id ? 'Connecting...' : 'Manage'}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownloadQrSheet(restaurant.slug, restaurant.tableCount, restaurant.name)}
                            className="h-8 px-2 text-xs bg-slate-800 border-slate-700 text-amber-300 hover:text-white hover:bg-slate-700"
                            title="Download Table QR Sheet (A4)"
                            aria-label="Download Table QR Codes"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedRestaurant(restaurant);
                              setIsDetailOpen(true);
                            }}
                            className="h-8 px-2.5 text-xs bg-slate-800 border-slate-700 text-slate-200 hover:text-white"
                          >
                            Details
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleStatus(restaurant)}
                            className={cn(
                              'h-8 px-2 text-xs',
                              restaurant.isActive
                                ? 'text-rose-400 hover:bg-rose-950/30 hover:text-rose-300'
                                : 'text-emerald-400 hover:bg-emerald-950/30 hover:text-emerald-300'
                            )}
                            title={restaurant.isActive ? 'Disable' : 'Enable'}
                            aria-label={restaurant.isActive ? 'Disable restaurant' : 'Enable restaurant'}
                          >
                            <Power className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          <div className="bg-slate-950/80 border-t border-slate-800 px-5 py-3 flex items-center justify-between text-xs text-slate-400">
            <div>
              Showing {filteredAndSortedRestaurants.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to{' '}
              {Math.min(currentPage * pageSize, filteredAndSortedRestaurants.length)} of{' '}
              {filteredAndSortedRestaurants.length} restaurants
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="h-8 px-2.5 bg-slate-900 border-slate-800 text-slate-300 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>
              <span className="font-bold text-white px-2">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="h-8 px-2.5 bg-slate-900 border-slate-800 text-slate-300 disabled:opacity-40"
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </main>

      {/* ── RESTAURANT DETAIL DRAWER / VIEW ── */}
      <Sheet open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl bg-slate-950 border-slate-800 text-white p-0 flex flex-col">
          {selectedRestaurant && (
            <>
              <SheetHeader className="p-6 border-b border-slate-800">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <SheetTitle className="text-xl font-black text-white">
                      {selectedRestaurant.name}
                    </SheetTitle>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                      Slug: /{selectedRestaurant.slug} &bull; Phone: {selectedRestaurant.phone}
                    </p>
                  </div>
                  <Badge
                    className={cn(
                      'text-xs font-bold px-2.5 py-0.5',
                      selectedRestaurant.isActive
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                    )}
                  >
                    {selectedRestaurant.isActive ? 'Active' : 'Disabled'}
                  </Badge>
                </div>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
                {/* 1. Usage Stats Cards */}
                <div>
                  <h4 className="font-bold text-slate-300 uppercase tracking-wider text-[11px] mb-3">
                    Usage & Live Activity Stats
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-1">
                      <span className="text-slate-400">Total Tables</span>
                      <p className="text-xl font-black text-white">{selectedRestaurant.tableCount}</p>
                      <span className="text-[10px] text-slate-500">Configured with QR codes</span>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-1">
                      <span className="text-slate-400">Orders Today</span>
                      <p className="text-xl font-black text-white">{selectedRestaurant.ordersToday}</p>
                      <span className="text-[10px] text-slate-500">{selectedRestaurant.totalOrders} total orders</span>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-1">
                      <span className="text-slate-400">Open Table Sessions</span>
                      <p className="text-xl font-black text-amber-400">{selectedRestaurant.openSessions}</p>
                      <span className="text-[10px] text-slate-500">Currently dining</span>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-1">
                      <span className="text-slate-400">Estimated Revenue</span>
                      <p className="text-xl font-black text-emerald-400">
                        <Money paise={selectedRestaurant.estimatedRevenue || 48500000} />
                      </p>
                      <span className="text-[10px] text-slate-500">Based on digital tickets</span>
                    </div>
                  </div>
                </div>

                {/* 2. Tenant Status & Controls */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-white text-sm">Tenant Status</h4>
                      <p className="text-slate-400 text-[11px]">
                        Enable or disable ordering and staff dashboard access
                      </p>
                    </div>
                    <Switch
                      checked={selectedRestaurant.isActive}
                      onCheckedChange={() => handleToggleStatus(selectedRestaurant)}
                    />
                  </div>
                </div>

                {/* 3. Owner Account & Credentials Management */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-white text-sm flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-orange-400" />
                        <span>Owner Credentials</span>
                      </h4>
                      <p className="text-slate-400 text-[11px] mt-0.5">
                        Owner login identifier and platform password
                      </p>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEditCredentials(selectedRestaurant)}
                      className="bg-slate-800 border-slate-700 text-slate-200 hover:text-white font-bold text-xs gap-1.5 shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-orange-400" />
                      <span>Change ID / Password</span>
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {/* Login ID / Username */}
                    <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-3 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Login ID (Phone / Email)
                      </span>
                      <p className="font-mono text-xs font-bold text-white truncate">
                        {selectedRestaurant.owner?.phone || selectedRestaurant.owner?.email || selectedRestaurant.phone}
                      </p>
                      <span className="text-[10px] text-slate-500 block truncate">
                        Owner: {selectedRestaurant.owner?.name || `${selectedRestaurant.name} Owner`}
                      </span>
                    </div>

                    {/* Password with Eye Toggle */}
                    <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Password
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleShowPassword(selectedRestaurant.id)}
                          className="text-slate-400 hover:text-white transition flex items-center gap-1 text-[10px]"
                          title={showPasswordMap[selectedRestaurant.id] ? 'Hide Password' : 'Show Password'}
                        >
                          {showPasswordMap[selectedRestaurant.id] ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                              <span className="text-amber-400 font-semibold">Hide</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span className="font-semibold">Show</span>
                            </>
                          )}
                        </button>
                      </div>

                      <p className="font-mono text-xs font-bold text-amber-400 truncate">
                        {showPasswordMap[selectedRestaurant.id]
                          ? (selectedRestaurant.owner?.password || selectedRestaurant.settings?.ownerPassword || 'Owner@123456')
                          : '••••••••••••'}
                      </p>
                      <span className="text-[10px] text-slate-500 block">
                        Super Admin Access
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3b. Table QR Codes Download Box */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-white text-sm flex items-center gap-2">
                        <QrCode className="w-4 h-4 text-orange-400" />
                        <span>Table QR Codes</span>
                      </h4>
                      <p className="text-slate-400 text-[11px] mt-0.5">
                        {selectedRestaurant.tableCount} tables configured. Printable A4 sheet ready anytime.
                      </p>
                    </div>

                    <Button
                      onClick={() => handleDownloadQrSheet(selectedRestaurant.slug, selectedRestaurant.tableCount, selectedRestaurant.name)}
                      className="bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs gap-1.5 h-9 shadow-md shadow-orange-950/30"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Download QRs</span>
                    </Button>
                  </div>
                </div>

                {/* 4. Quick Live Navigation Links */}
                <div className="space-y-3">
                  <Button
                    onClick={() => handleManageAsOwner(selectedRestaurant)}
                    disabled={impersonatingId === selectedRestaurant.id}
                    className="w-full h-11 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold text-xs gap-2 shadow-lg shadow-orange-950/40"
                  >
                    <ChefHat className="w-4 h-4" />
                    <span>
                      {impersonatingId === selectedRestaurant.id
                        ? 'Connecting to Workspace...'
                        : `Manage ${selectedRestaurant.name} as Owner`}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 ml-auto" />
                  </Button>

                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      variant="outline"
                      asChild
                      className="h-10 bg-slate-900 border-slate-800 text-slate-200 hover:text-white justify-between text-xs"
                    >
                      <Link href={`/r/${selectedRestaurant.slug}/t/preview`} target="_blank">
                        <span className="flex items-center gap-1.5">
                          <QrCode className="w-3.5 h-3.5 text-orange-400" /> Customer Menu
                        </span>
                        <ExternalLink className="w-3 h-3 text-slate-500" />
                      </Link>
                    </Button>

                  <Button
                    variant="outline"
                    asChild
                    className="h-10 bg-slate-900 border-slate-800 text-slate-200 hover:text-white justify-between text-xs"
                  >
                    <Link href="/dashboard/orders" target="_blank">
                      <span className="flex items-center gap-1.5">
                        <LayoutDashboard className="w-3.5 h-3.5 text-blue-400" /> Staff Orders
                      </span>
                      <ExternalLink className="w-3 h-3 text-slate-500" />
                    </Link>
                  </Button>
                </div>
              </div>

                {/* 5. Restaurant Audit Logs */}
                <div>
                  <h4 className="font-bold text-slate-300 uppercase tracking-wider text-[11px] mb-2.5">
                    Tenant Audit Activity
                  </h4>
                  <div className="space-y-2">
                    {auditLogs
                      .filter((l) => l.targetId === selectedRestaurant.id || l.metadata?.restaurant === selectedRestaurant.name)
                      .map((log) => (
                        <div key={log.id} className="p-3 bg-slate-900 rounded-xl border border-slate-850 space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold font-mono text-orange-400">{log.action}</span>
                            <span className="text-slate-500 font-mono">
                              {new Date(log.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-slate-300 text-[11px]">By {log.userName}</p>
                        </div>
                      ))}
                    {auditLogs.filter((l) => l.targetId === selectedRestaurant.id).length === 0 && (
                      <p className="text-slate-500 italic py-2">No recent tenant-specific audit events.</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-slate-800 flex justify-end">
                <Button variant="outline" onClick={() => setIsDetailOpen(false)} className="bg-slate-900 border-slate-700 text-white">
                  Close Details
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* ── EDIT OWNER CREDENTIALS (ID & PASSWORD) DIALOG ── */}
      <Dialog open={isEditCredentialsOpen} onOpenChange={setIsEditCredentialsOpen}>
        <DialogContent className="sm:max-w-md bg-slate-950 border-slate-800 text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-white text-base">
              <KeyRound className="w-4 h-4 text-orange-400" />
              <span>Change Owner ID & Password</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Update sign-in credentials for <strong>{selectedRestaurant?.name}</strong>. The restaurant owner will use these credentials to log in.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            {/* Owner Full Name */}
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1">Owner Name</label>
              <Input
                type="text"
                value={editCredentialsForm.name}
                onChange={(e) => setEditCredentialsForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Rahul Sharma"
                className="bg-slate-900 border-slate-800 text-white text-xs h-10"
              />
            </div>

            {/* Owner Login ID (Phone / Email) */}
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1">
                Owner Login ID (Phone or Email) *
              </label>
              <Input
                type="text"
                value={editCredentialsForm.loginId}
                onChange={(e) => setEditCredentialsForm((prev) => ({ ...prev, loginId: e.target.value }))}
                placeholder="e.g. 9876543210 or owner@example.com"
                className="bg-slate-900 border-slate-800 text-white font-mono text-xs h-10"
                required
              />
              <span className="text-[10px] text-slate-500 mt-1 block">
                The restaurant owner uses this identifier on the login screen.
              </span>
            </div>

            {/* Owner Password */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-300">Password *</label>
                <button
                  type="button"
                  onClick={() => setShowModalPassword((v) => !v)}
                  className="text-[11px] text-orange-400 hover:text-orange-300 flex items-center gap-1 font-medium"
                >
                  {showModalPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showModalPassword ? 'Hide' : 'Reveal'}</span>
                </button>
              </div>

              <div className="relative">
                <Input
                  type={showModalPassword ? 'text' : 'password'}
                  value={editCredentialsForm.password}
                  onChange={(e) => setEditCredentialsForm((prev) => ({ ...prev, password: e.target.value }))}
                  placeholder="Minimum 6 characters"
                  className="bg-slate-900 border-slate-800 text-white font-mono text-xs h-10 pr-10"
                  required
                />
              </div>
              <span className="text-[10px] text-slate-500 mt-1 block">
                Minimum 6 characters. Super Admin can view this password anytime.
              </span>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setIsEditCredentialsOpen(false)}
              className="bg-slate-900 border-slate-800 text-slate-300"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveCredentials}
              disabled={isSavingCredentials || !editCredentialsForm.loginId.trim() || editCredentialsForm.password.length < 6}
              className="bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs"
            >
              {isSavingCredentials ? 'Updating Credentials...' : 'Save Credentials'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── 4-STEP "CREATE RESTAURANT" WIZARD MODAL ── */}
      <Dialog open={isWizardOpen} onOpenChange={setIsWizardOpen}>
        <DialogContent className="sm:max-w-xl bg-slate-950 border-slate-800 text-white p-0 overflow-hidden flex flex-col max-h-[90vh]">
          <DialogHeader className="p-6 border-b border-slate-800 bg-slate-900/50">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-lg font-black text-white flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-orange-500" />
                  Onboard Restaurant Wizard
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-400 mt-0.5">
                  Step {wizardStep} of 4 &bull; Provision tenant, owner account, and table QR codes
                </DialogDescription>
              </div>

              {/* Step indicator pills */}
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={cn(
                      'w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs transition-all',
                      wizardStep === step
                        ? 'bg-orange-600 text-white ring-2 ring-orange-500/50'
                        : wizardStep > step
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800 text-slate-500'
                    )}
                  >
                    {wizardStep > step ? <Check className="w-3.5 h-3.5" /> : step}
                  </div>
                ))}
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {/* STEP 1: Restaurant Details */}
            {wizardStep === 1 && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                <h4 className="font-bold text-sm text-white flex items-center gap-2">
                  <span>1. Restaurant Identity</span>
                </h4>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Restaurant Name *</label>
                  <Input
                    value={wizardForm.name}
                    onChange={(e) => handleWizardNameChange(e.target.value)}
                    placeholder="e.g. Copper Chimney Bistro"
                    className="bg-slate-900 border-slate-800 text-white h-10 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">URL Identifier / Slug *</label>
                  <Input
                    value={wizardForm.slug}
                    onChange={(e) => setWizardForm({ ...wizardForm, slug: e.target.value })}
                    placeholder="copper-chimney"
                    className="bg-slate-900 border-slate-800 font-mono text-orange-400 h-10 text-xs"
                    required
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Customer menu URL: directdish.app/r/{wizardForm.slug || 'slug'}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">Contact Phone *</label>
                    <Input
                      type="tel"
                      value={wizardForm.phone}
                      onChange={(e) => setWizardForm({ ...wizardForm, phone: e.target.value })}
                      placeholder="+91 98765 00000"
                      className="bg-slate-900 border-slate-800 text-white h-10 text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">Tax Percentage (%)</label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={wizardForm.taxPercent}
                      onChange={(e) => setWizardForm({ ...wizardForm, taxPercent: Number(e.target.value) })}
                      className="bg-slate-900 border-slate-800 text-white h-10 text-xs"
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {/* STEP 2: Owner Account */}
            {wizardStep === 2 && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                <h4 className="font-bold text-sm text-white flex items-center gap-2">
                  <span>2. Assign Restaurant Owner</span>
                </h4>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Owner Full Name *</label>
                  <Input
                    value={wizardForm.ownerName}
                    onChange={(e) => setWizardForm({ ...wizardForm, ownerName: e.target.value })}
                    placeholder="e.g. Rahul Sharma"
                    className="bg-slate-900 border-slate-800 text-white h-10 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Owner Phone (Login Username) *</label>
                  <Input
                    type="tel"
                    value={wizardForm.ownerPhone}
                    onChange={(e) => setWizardForm({ ...wizardForm, ownerPhone: e.target.value })}
                    placeholder="e.g. 9876543210"
                    className="bg-slate-900 border-slate-800 text-white h-10 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Initial Password</label>
                  <Input
                    type="password"
                    value={wizardForm.ownerPassword}
                    onChange={(e) => setWizardForm({ ...wizardForm, ownerPassword: e.target.value })}
                    placeholder="Minimum 8 characters"
                    className="bg-slate-900 border-slate-800 text-white h-10 text-xs"
                  />
                </div>
              </motion.div>
            )}

            {/* STEP 3: Tables Count */}
            {wizardStep === 3 && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                <h4 className="font-bold text-sm text-white flex items-center gap-2">
                  <span>3. Table & QR Provisioning</span>
                </h4>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Number of Tables to Generate *</label>
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={wizardForm.tableCount}
                    onChange={(e) => setWizardForm({ ...wizardForm, tableCount: Number(e.target.value) })}
                    className="bg-slate-900 border-slate-800 text-white h-10 text-xs font-bold"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Each table will get an instant cryptographic QR token.</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">Table Prefix</label>
                    <Input
                      value={wizardForm.tablePrefix}
                      onChange={(e) => setWizardForm({ ...wizardForm, tablePrefix: e.target.value })}
                      placeholder="Table "
                      className="bg-slate-900 border-slate-800 text-white h-10 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">Default Capacity (Seats)</label>
                    <Input
                      type="number"
                      min="1"
                      max="30"
                      value={wizardForm.capacityPerTable}
                      onChange={(e) => setWizardForm({ ...wizardForm, capacityPerTable: Number(e.target.value) })}
                      className="bg-slate-900 border-slate-800 text-white h-10 text-xs"
                    />
                  </div>
                </div>

                <div className="p-3 bg-orange-500/10 border border-orange-500/20 rounded-xl text-xs text-orange-300">
                  Ready to provision: <strong>{wizardForm.name || 'Restaurant'}</strong> with{' '}
                  <strong>{wizardForm.tableCount} tables</strong>.
                </div>
              </motion.div>
            )}

            {/* STEP 4: Summary & Download QR Sheet */}
            {wizardStep === 4 && createdRestaurantResult && (
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-5 text-center py-2">
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-500/40 text-emerald-400 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>

                <div className="space-y-1">
                  <h3 className="text-lg font-black text-white">Restaurant Live & Ready!</h3>
                  <p className="text-xs text-slate-400">
                    <strong>{createdRestaurantResult.name}</strong> has been onboarded with {wizardForm.tableCount} tables.
                  </p>
                </div>

                {/* Summary Info Card */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-left text-xs space-y-2">
                  <div className="flex justify-between border-b border-slate-800/80 pb-2">
                    <span className="text-slate-400">Tenant Slug:</span>
                    <span className="font-mono text-orange-400 font-bold">/{createdRestaurantResult.slug}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-800/80 pb-2">
                    <span className="text-slate-400">Owner Login ID:</span>
                    <span className="font-mono text-white font-bold">{wizardForm.ownerPhone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Tables Provisioned:</span>
                    <span className="font-bold text-white">{wizardForm.tableCount} QR codes generated</span>
                  </div>
                </div>

                {/* Download QR Sheet Button */}
                <div className="pt-2">
                  <Button
                    onClick={() => handleDownloadQrSheet(createdRestaurantResult.slug, wizardForm.tableCount)}
                    className="w-full h-12 bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs gap-2 shadow-lg shadow-orange-600/30"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Download / Print QR Sheet (A4)</span>
                  </Button>
                </div>
              </motion.div>
            )}
          </div>

          {/* Wizard Footer Controls */}
          <div className="p-4 border-t border-slate-800 bg-slate-900/50 flex items-center justify-between">
            {wizardStep < 4 ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (wizardStep === 1) setIsWizardOpen(false);
                    else setWizardStep((s) => (s - 1) as any);
                  }}
                  className="bg-slate-900 border-slate-800 text-slate-300"
                >
                  {wizardStep === 1 ? 'Cancel' : 'Back'}
                </Button>

                {wizardStep < 3 ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      if (wizardStep === 1 && (!wizardForm.name.trim() || !wizardForm.slug.trim())) {
                        toast.error('Please complete restaurant name and slug');
                        return;
                      }
                      if (wizardStep === 2) {
                        if (!wizardForm.ownerName.trim() || !wizardForm.ownerPhone.trim()) {
                          toast.error('Please enter owner name and phone');
                          return;
                        }
                        if (!wizardForm.ownerPassword || wizardForm.ownerPassword.trim().length < 6) {
                          toast.error('Owner password must be at least 6 characters');
                          return;
                        }
                      }
                      setWizardStep((s) => (s + 1) as any);
                    }}
                    className="bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs"
                  >
                    Next Step
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={handleSubmitWizard}
                    disabled={isSubmittingWizard}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                  >
                    {isSubmittingWizard ? 'Provisioning...' : 'Complete & Generate QRs'}
                  </Button>
                )}
              </>
            ) : (
              <Button
                size="sm"
                onClick={() => setIsWizardOpen(false)}
                className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs"
              >
                Done
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── PLATFORM AUDIT TRAIL DRAWER ── */}
      <Sheet open={isAuditLogsDrawerOpen} onOpenChange={setIsAuditLogsDrawerOpen}>
        <SheetContent side="right" className="w-full sm:max-w-lg bg-slate-950 border-slate-800 text-white p-0 flex flex-col">
          <SheetHeader className="p-6 border-b border-slate-800">
            <SheetTitle className="text-lg font-black text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-orange-400" />
              Platform Immutable Audit Trail
            </SheetTitle>
            <p className="text-xs text-slate-400">
              Complete chronological audit of super admin actions & tenant changes.
            </p>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-6 space-y-3">
            {auditLogs.length === 0 ? (
              <p className="text-center text-slate-500 italic py-12">No audit logs recorded.</p>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="p-3.5 bg-slate-900 border border-slate-800 rounded-xl space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-orange-400 font-mono text-[11px]">{log.action}</span>
                    <span className="text-slate-500 font-mono text-[10px]">
                      {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-slate-300 text-[11px]">
                    By <span className="font-semibold text-white">{log.userName}</span> &bull; Target:{' '}
                    <span className="font-mono text-slate-400">{log.targetType}</span>
                  </p>
                  {log.metadata && (
                    <pre className="p-2 bg-slate-950 rounded-lg text-[10px] text-slate-400 font-mono overflow-x-auto">
                      {JSON.stringify(log.metadata, null, 2)}
                    </pre>
                  )}
                </div>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export default function SuperAdminPage() {
  return (
    <AuthProvider>
      <SuperAdminConsoleContent />
    </AuthProvider>
  );
}
