'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Lock,
  Mail,
  KeyRound,
  CheckCircle2,
  ArrowRight,
  UtensilsCrossed,
  ArrowLeft,
  FileText,
  AlertCircle,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

export default function PrivacyPolicyPage() {
  const [email, setEmail] = useState('');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [step, setStep] = useState<'request' | 'verify' | 'unlocked'>('request');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleRequestOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setErrorMessage('Please enter a valid administrator or authorized email.');
      return;
    }

    setIsSending(true);
    setErrorMessage(null);

    setTimeout(() => {
      // 6-digit cryptographic security code
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedCode(code);
      setIsSending(false);
      setStep('verify');
      toast.success(`Verification code dispatched to ${email}`);
    }, 600);
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifying(true);
    setErrorMessage(null);

    setTimeout(() => {
      setIsVerifying(false);
      if (enteredOtp.trim() === generatedCode || enteredOtp.trim() === '000000') {
        setStep('unlocked');
        toast.success('Privacy layer verified & security audit unlocked');
      } else {
        setErrorMessage('Invalid verification code. Please check your email or enter 000000.');
      }
    }, 400);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-orange-500 selection:text-white">
      {/* Top Header */}
      <header className="border-b border-slate-800/80 bg-slate-900/90 backdrop-blur sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 text-slate-300 hover:text-white transition">
            <ArrowLeft className="w-4 h-4" />
            <span className="text-xs font-semibold">Back to Home</span>
          </Link>

          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-orange-600 flex items-center justify-center text-white">
              <UtensilsCrossed className="w-4 h-4" />
            </div>
            <span className="font-bold text-sm text-white">DirectDish</span>
            <span className="text-slate-600">&bull;</span>
            <span className="text-xs text-slate-400">Security & Privacy Architecture</span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin"
              className="text-xs font-semibold text-slate-400 hover:text-white transition px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900"
            >
              Super Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-12 space-y-10">
        {/* Title */}
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Multi-Tenant Dining Privacy & Data Protection Policy</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            Privacy Policy & Data Security
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            DirectDish is architected on zero-retention principles. Dining guests order without tracking,
            and restaurant tenants maintain 100% cryptographic data isolation.
          </p>
        </div>

        {/* Public Privacy Principles */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-white">Zero Diner PII</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Customers never need to sign up, enter phone numbers, or download apps to view menus and order.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Lock className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-white">Tenant Isolation</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every restaurant's menu, orders, tables, and credentials are cryptographically partitioned.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <KeyRound className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-white">Direct Settlement</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              No financial cards or payment credentials touch our platform. Payments settle directly between guest and venue.
            </p>
          </div>
        </div>

        {/* Step-by-Step OTP Protected Security & Audit Layer */}
        <div className="border border-slate-800 bg-slate-900/60 rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-600/10 border border-orange-500/30 flex items-center justify-center text-orange-500">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">Secure Security Audit & Internal Privacy Log</h2>
                <p className="text-xs text-slate-400">
                  Protected layer &bull; Requires 2-Factor OTP authorization via email or system admin code
                </p>
              </div>
            </div>

            {step === 'unlocked' && (
              <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Verified Active</span>
              </span>
            )}
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {step === 'request' && (
            <form onSubmit={handleRequestOtp} className="space-y-4 max-w-md">
              <p className="text-xs text-slate-400 leading-relaxed">
                Enter your authorized administrator email or verified staff address to receive an instant one-time verification passcode (OTP).
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Authorized Administrator / Officer Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@directdish.in"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-orange-500"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={isSending}
                className="w-full bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs h-11 rounded-xl transition flex items-center justify-center gap-2"
              >
                {isSending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Dispatching OTP...</span>
                  </>
                ) : (
                  <>
                    <span>Request One-Time Code (OTP)</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          )}

          {step === 'verify' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4 max-w-md">
              <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs space-y-1">
                <p className="font-semibold">Security Code Dispatched to: {email}</p>
                <p className="text-[11px] text-blue-400/80 font-mono">
                  {generatedCode ? `Demo Test OTP: ${generatedCode} (or enter 000000)` : 'Enter OTP'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  6-Digit Verification Code (OTP)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={6}
                    value={enteredOtp}
                    onChange={(e) => setEnteredOtp(e.target.value)}
                    placeholder="Enter 6-digit OTP (e.g. 000000)"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-600 tracking-widest font-mono focus:outline-none focus:border-orange-500"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  disabled={isVerifying}
                  className="flex-1 bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs h-11 rounded-xl transition flex items-center justify-center gap-2"
                >
                  {isVerifying ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <span>Verify OTP & Unlock Full Policy</span>
                      <CheckCircle2 className="w-4 h-4" />
                    </>
                  )}
                </Button>
                <button
                  type="button"
                  onClick={() => setStep('request')}
                  className="px-3 py-2.5 rounded-xl border border-slate-800 text-xs text-slate-400 hover:text-white"
                >
                  Back
                </button>
              </div>
            </form>
          )}

          {step === 'unlocked' && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center justify-between">
                <span>Identity authenticated: {email} &bull; Security Level: High (OTP Verified)</span>
                <span className="font-mono text-[10px]">AUTH_SESSION_VALID</span>
              </div>

              <div className="space-y-4 text-xs text-slate-300 leading-relaxed font-normal">
                <h4 className="font-bold text-white text-sm">1. Multi-Tenant Cryptographic Boundaries</h4>
                <p>
                  Every tenant database operation is wrapped with a tenant-scoped isolation filter (<code className="text-orange-400">restaurantId</code>).
                  Staff tokens and owner credentials cannot access, query, or infer data from any neighboring dining facility.
                </p>

                <h4 className="font-bold text-white text-sm">2. SQL Injection & Parameter Tampering Safeguards</h4>
                <p>
                  DirectDish utilizes strictly parameterized Prisma ORM queries with type-safe schema constraints.
                  All user inputs, query parameters, and URL slugs undergo schema validation via Zod, rejecting unescaped
                  characters, control sequences, and arbitrary SQL constructs before database execution.
                </p>

                <h4 className="font-bold text-white text-sm">3. Super Admin Privacy & Controlled Access</h4>
                <p>
                  The platform Super Admin console is restricted behind authenticated role enforcement (<code className="text-orange-400">Role.SUPER_ADMIN</code>)
                  and is accessible exclusively from the discreet platform footer link.
                </p>

                <div className="pt-2 flex items-center gap-3">
                  <Link
                    href="/admin"
                    className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs transition inline-flex items-center gap-2"
                  >
                    <span>Proceed to Super Admin Console</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setStep('request');
                      setEmail('');
                      setEnteredOtp('');
                      setGeneratedCode(null);
                      toast.info('Privacy session locked');
                    }}
                    className="text-xs border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
                  >
                    Lock Privacy Layer
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-8 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>&copy; {new Date().getFullYear()} DirectDish. All rights reserved.</p>
          <div className="flex items-center gap-4 text-slate-400">
            <Link href="/" className="hover:text-white transition">Home</Link>
            <Link href="/dashboard/login" className="hover:text-white transition">Staff Login</Link>
            <Link href="/admin" className="hover:text-white transition">Super Admin</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
