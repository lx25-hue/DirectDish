'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  UtensilsCrossed,
  Smartphone,
  ChefHat,
  LayoutGrid,
  ShieldCheck,
  Printer,
  Wifi,
  Zap,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  Volume2,
  Sparkles,
  Clock,
  DollarSign,
  Layers,
  ShieldAlert,
  FileText,
  QrCode,
  Flame,
  Check,
  Users,
  Building2,
  Lock,
} from 'lucide-react';

export default function HomePage() {
  const [activeSimulatorStep, setActiveSimulatorStep] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'customer' | 'staff' | 'kitchen' | 'admin'>('customer');

  const simulatorSteps = [
    {
      step: 1,
      title: '1. Scan & Order',
      status: 'NEW',
      color: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
      description: 'Diner places Margherita Pizza & Truffle Bruschetta at Table 4. Order enters queue.',
      staffAction: 'Loud recurring chime alerts staff tablet.',
    },
    {
      step: 2,
      title: '2. Kitchen Accepts',
      status: 'ACCEPTED',
      color: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
      description: 'Head waiter taps Accept. Thermal ticket prints automatically on 80mm roll.',
      staffAction: 'Moved to Kitchen queue. Timer starts.',
    },
    {
      step: 3,
      title: '3. Chef Prepares',
      status: 'PREPARING',
      color: 'bg-orange-500/10 text-orange-400 border-orange-500/30',
      description: 'Cook station taps ticket to mark in the oven. Live diner screen updates with flame pulse.',
      staffAction: 'Elapsed timer: 06:45. Cook station in focus.',
    },
    {
      step: 4,
      title: '4. Ready to Serve',
      status: 'READY',
      color: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
      description: 'Kitchen marks dishes ready. Floor staff notified to run plates to Table 4.',
      staffAction: 'Card highlighted in purple for table runners.',
    },
    {
      step: 5,
      title: '5. Served & Paid',
      status: 'SERVED',
      color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
      description: 'Guest enjoys meal, requests check, pays waiter directly at table. Session closed.',
      staffAction: '100% money collected directly. 0% gateway fees.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-orange-500 selection:text-white">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-orange-600 via-amber-600 to-orange-700 px-4 py-2 text-center text-xs sm:text-sm font-medium text-white shadow-inner flex items-center justify-center gap-2">
        <Sparkles className="w-4 h-4 animate-spin text-amber-200" />
        <span>DirectDish 2.0: Zero-Payment Gateway Dine-In Architecture for Modern Restaurants</span>
        <span className="hidden md:inline px-2 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">Pilot Ready</span>
      </div>

      {/* Main Navigation */}
      <header className="border-b border-slate-800/80 bg-slate-900/90 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-500 via-amber-500 to-rose-500 flex items-center justify-center shadow-lg shadow-orange-500/25">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-black tracking-tight text-white">DirectDish</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/30">
                  v2.0
                </span>
              </div>
              <p className="text-[10px] text-slate-400 hidden sm:block">Zero-Payment Table Ordering & Operations</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-xs sm:text-sm font-medium text-slate-300">
            <a href="#how-it-works" className="hover:text-orange-400 transition">How it Works</a>
            <a href="#interfaces" className="hover:text-orange-400 transition">Interfaces</a>
            <a href="#simulator" className="hover:text-orange-400 transition">Live Simulator</a>
            <Link href="/features" className="hover:text-orange-400 transition">Feature Tour</Link>
            <Link href="/pilot-guide" className="hover:text-orange-400 transition">Pilot Guide</Link>
          </nav>

          {/* Direct CTA Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/dashboard/login"
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700 transition border border-slate-700"
            >
              Staff Login
            </Link>
            <Link
              href="/r/bella-italia/t/demo-table-1"
              className="px-4 py-1.5 rounded-xl text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white shadow-md shadow-orange-600/30 transition flex items-center gap-1.5"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Diner Demo</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(234,88,12,0.15),rgba(255,255,255,0))] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="text-center max-w-3xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Zero App Downloads &bull; Zero OTP Logins &bull; Zero 2-3% Gateway Cuts</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight">
              The Frictionless Table Ordering System{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-amber-400 to-rose-400">
                Built for Real Restaurants.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed font-normal">
              Diners scan the table QR code, browse mouthwatering dish photography, and submit orders directly to your kitchen in seconds. No apps, no phone numbers, and no payment gateways. You collect the final bill in cash or card directly.
            </p>

            {/* Quick Action CTAs */}
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <Link
                href="/r/bella-italia/t/demo-table-1"
                className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold text-sm shadow-xl shadow-orange-600/30 transition flex items-center gap-2 group"
              >
                <Smartphone className="w-4 h-4 group-hover:scale-110 transition" />
                <span>Experience Customer Menu (Table 4)</span>
                <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition" />
              </Link>

              <Link
                href="/dashboard/orders"
                className="px-6 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-sm border border-slate-800 shadow-lg transition flex items-center gap-2"
              >
                <LayoutGrid className="w-4 h-4 text-orange-400" />
                <span>Open Staff Live Orders Board</span>
              </Link>
            </div>

            {/* Value Highlights Pill Row */}
            <div className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-3.5 backdrop-blur">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 mb-1">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  <span>Sub-150KB PWA</span>
                </div>
                <p className="text-[11px] text-slate-400">Loads in &lt;1s even on spotty 2G/3G mobile data.</p>
              </div>

              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-3.5 backdrop-blur">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-400 mb-1">
                  <DollarSign className="w-4 h-4 flex-shrink-0" />
                  <span>0% Payment Cuts</span>
                </div>
                <p className="text-[11px] text-slate-400">Keep 100% of revenue. Bill guests outside the system.</p>
              </div>

              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-3.5 backdrop-blur">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-400 mb-1">
                  <Volume2 className="w-4 h-4 flex-shrink-0" />
                  <span>Audible Alarms</span>
                </div>
                <p className="text-[11px] text-slate-400">Repeating sound ensures cooks never miss an order.</p>
              </div>

              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-3.5 backdrop-blur">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-400 mb-1">
                  <Printer className="w-4 h-4 flex-shrink-0" />
                  <span>80mm Thermal Print</span>
                </div>
                <p className="text-[11px] text-slate-400">Native browser print dialog for kitchen tickets.</p>
              </div>
            </div>
          </div>

          {/* Interactive Split Mockup Preview */}
          <div className="mt-12 lg:mt-16 bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-4 sm:p-6 lg:p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-orange-600/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-orange-500" />
                  <span>Live Product Preview</span>
                </h3>
                <p className="text-xs text-slate-400">Synchronized diner and kitchen views operating simultaneously</p>
              </div>

              {/* View Switcher Tabs */}
              <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                <button
                  onClick={() => setActiveTab('customer')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    activeTab === 'customer'
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Diner Screen
                </button>
                <button
                  onClick={() => setActiveTab('staff')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    activeTab === 'staff'
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Staff Board
                </button>
                <button
                  onClick={() => setActiveTab('kitchen')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    activeTab === 'kitchen'
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Kitchen KDS
                </button>
              </div>
            </div>

            {/* Mockup Display */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Left Column: Phone Showcase */}
              <div className="lg:col-span-5 flex justify-center">
                <div className="w-full max-w-xs bg-slate-900 border-4 border-slate-800 rounded-[2.5rem] shadow-2xl p-3.5 space-y-3 relative overflow-hidden">
                  <div className="h-4 w-28 bg-slate-800 rounded-full mx-auto" />
                  
                  {/* Phone Header */}
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                    <div>
                      <h4 className="font-bold text-xs text-white">Bella Italia Trattoria</h4>
                      <p className="text-[10px] text-orange-400 font-semibold">Table 4 &bull; Dine-in</p>
                    </div>
                    <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                      Open
                    </span>
                  </div>

                  {/* Sample Dish Card 1 */}
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex gap-2.5 items-center">
                    <img
                      src="https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=200&q=80"
                      alt="Margherita Pizza"
                      className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 border border-emerald-600 flex items-center justify-center p-[1px]">
                          <span className="w-1.5 h-1.5 bg-emerald-600 rounded-full" />
                        </span>
                        <h5 className="font-bold text-xs text-white truncate">Margherita D.O.P.</h5>
                      </div>
                      <p className="text-[10px] text-slate-400 line-clamp-1">San Marzano, fior di latte, basil</p>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-xs font-bold text-orange-400">₹520</span>
                        <span className="px-2 py-0.5 bg-orange-600 text-white rounded-md text-[10px] font-bold">
                          Add +
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Sample Dish Card 2 */}
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex gap-2.5 items-center">
                    <img
                      src="https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?auto=format&fit=crop&w=200&q=80"
                      alt="Burrata Bruschetta"
                      className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 border border-emerald-600 flex items-center justify-center p-[1px]">
                          <span className="w-1.5 h-1.5 bg-emerald-600 rounded-full" />
                        </span>
                        <h5 className="font-bold text-xs text-white truncate">Truffle Burrata</h5>
                      </div>
                      <p className="text-[10px] text-slate-400 line-clamp-1">Sourdough, heirloom tomatoes</p>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-xs font-bold text-orange-400">₹380</span>
                        <span className="px-2 py-0.5 bg-orange-600 text-white rounded-md text-[10px] font-bold">
                          Add +
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Floating Sticky Cart */}
                  <div className="bg-orange-600 text-white p-2.5 rounded-xl flex items-center justify-between text-xs font-bold shadow-lg">
                    <span>2 Items in Cart</span>
                    <span>₹945 &bull; View Cart &rarr;</span>
                  </div>

                  <div className="text-center pt-1">
                    <Link
                      href="/r/bella-italia/t/demo-table-1"
                      className="text-[11px] text-orange-400 hover:underline font-semibold"
                    >
                      Open Live Mobile View &rarr;
                    </Link>
                  </div>
                </div>
              </div>

              {/* Right Column: Staff Board Showcase */}
              <div className="lg:col-span-7 bg-slate-950 border border-slate-800/80 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                    <span className="text-xs font-bold text-white uppercase tracking-wider">Live Kitchen Sync</span>
                  </div>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20 font-mono">
                    Socket.IO Connected
                  </span>
                </div>

                {/* Staff Order Ticket Card */}
                <div className="border border-slate-800 bg-slate-900 rounded-xl p-3.5 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-white">#14 &bull; Table 4</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          NEW ORDER
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-amber-400" />
                        <span>Just now &bull; 2 items</span>
                      </p>
                    </div>
                    <span className="text-xs font-bold text-slate-300">Est. ₹945</span>
                  </div>

                  {/* Items summary */}
                  <div className="bg-slate-950 p-2.5 rounded-lg text-xs space-y-1 font-mono text-slate-300">
                    <div className="flex justify-between">
                      <span>1x Margherita D.O.P. (Extra crispy)</span>
                      <span className="text-slate-400">₹520</span>
                    </div>
                    <div className="flex justify-between">
                      <span>1x Truffle Burrata Bruschetta</span>
                      <span className="text-slate-400">₹380</span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      href="/dashboard/orders"
                      className="flex-1 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold text-center transition"
                    >
                      Accept Order
                    </Link>
                    <Link
                      href="/dashboard/orders"
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                    >
                      Print Slip
                    </Link>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/20 text-xs text-orange-300 flex items-center justify-between">
                  <span>🛎️ Sound Alert Triggered on New Orders</span>
                  <Link href="/dashboard/orders" className="font-bold underline hover:text-white">
                    Test in Dashboard &rarr;
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interfaces Showcase Section */}
      <section id="interfaces" className="py-16 bg-slate-900/50 border-t border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <h2 className="text-3xl font-black text-white tracking-tight">Five Dedicated Interfaces, One System</h2>
            <p className="text-sm text-slate-400">
              Each stakeholder gets a tailored, purpose-built surface designed for zero distraction and maximum operational speed.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* 1. Customer Dine-in */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 hover:border-orange-500/40 transition flex flex-col justify-between group">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 group-hover:scale-105 transition">
                  <Smartphone className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white">Diner QR Experience</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Fast mobile web application. Categorized dish list with appetizing photos, Veg/Non-veg indicators, persistent local cart, and real-time order tracking.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">No App</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">No Login</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Offline Safe</span>
                </div>
              </div>
              <Link
                href="/r/bella-italia/t/demo-table-1"
                className="mt-4 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs text-center transition flex items-center justify-center gap-1.5"
              >
                <span>Launch Table 4 Diner Menu</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* 2. Staff Live Orders Board */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 hover:border-orange-500/40 transition flex flex-col justify-between group">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 group-hover:scale-105 transition">
                  <LayoutGrid className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white">Staff Orders Board</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Real-time kanban workflow across New, In Kitchen, and Ready columns. Audible recurring alarm, reject with reason, and thermal ticket printing.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Sound Alarms</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">80mm Print</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Live Socket</span>
                </div>
              </div>
              <Link
                href="/dashboard/orders"
                className="mt-4 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs text-center transition flex items-center justify-center gap-1.5 border border-slate-700"
              >
                <span>Open Staff Orders Board</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* 3. Floor Plan & Table Sessions */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 hover:border-orange-500/40 transition flex flex-col justify-between group">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition">
                  <Users className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white">Floor & Tables Management</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Live table map showing occupied vs free tables, open orders, running bill estimates, "Mark Served", and 1-tap table close session turnover.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Session Close</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Idle Detection</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">QR Regenerate</span>
                </div>
              </div>
              <Link
                href="/dashboard/tables"
                className="mt-4 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs text-center transition flex items-center justify-center gap-1.5 border border-slate-700"
              >
                <span>View Floor & Tables</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* 4. Kitchen Display Station (KDS) */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 hover:border-orange-500/40 transition flex flex-col justify-between group">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 group-hover:scale-105 transition">
                  <ChefHat className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white">Kitchen Display System (KDS)</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  High-contrast chef interface designed for kitchen wall tablets. Extra-large typography, tap-to-progress stage, and zero price clutter.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Cook Mode</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">High Contrast</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Zero Prices</span>
                </div>
              </div>
              <Link
                href="/kitchen"
                className="mt-4 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs text-center transition flex items-center justify-center gap-1.5 border border-slate-700"
              >
                <span>Open Kitchen Station</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* 5. Platform Super-Admin */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 hover:border-orange-500/40 transition flex flex-col justify-between group">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 group-hover:scale-105 transition">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white">Platform Super-Admin</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Multi-tenant control console: Onboard restaurants, generate owner logins, bulk-provision cryptographic table QRs, and monitor audit trails.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Multi-Tenant</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Kill-Switch</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Audit Logs</span>
                </div>
              </div>
              <Link
                href="/admin"
                className="mt-4 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs text-center transition flex items-center justify-center gap-1.5 border border-slate-700"
              >
                <span>Launch Super Admin</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* 6. Settings & Menu Management */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 hover:border-orange-500/40 transition flex flex-col justify-between group">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 group-hover:scale-105 transition">
                  <Printer className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white">Printable QR & Menu POS</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Download crisp 300-DPI printable QR sheets for acrylic table stands. Manage availability toggles and restaurant operating hours.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">PDF Sheets</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Menu Toggle</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">Tax Settings</span>
                </div>
              </div>
              <Link
                href="/dashboard/tables/manage"
                className="mt-4 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs text-center transition flex items-center justify-center gap-1.5 border border-slate-700"
              >
                <span>Manage Tables & QRs</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How it Works Section */}
      <section id="how-it-works" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20 text-xs font-bold">
            <Zap className="w-3.5 h-3.5" />
            <span>Operational Simplicity</span>
          </div>
          <h2 className="text-3xl font-black text-white tracking-tight">How DirectDish Operates</h2>
          <p className="text-sm text-slate-400">
            A frictionless flow that connects diners directly to the kitchen while preserving the restaurant's existing payment workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {/* Step 1 */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 relative">
            <div className="w-10 h-10 rounded-xl bg-orange-600 flex items-center justify-center text-white font-black text-sm shadow-md shadow-orange-600/30">
              1
            </div>
            <h3 className="text-lg font-bold text-white">Diner Scans & Selects</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Customer sits at Table 4 and scans the QR code with their default camera app. The PWA menu loads in under a second with clear photos and dietary tags.
            </p>
            <div className="pt-2 border-t border-slate-800/80 text-[11px] text-emerald-400 font-semibold flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>No signup or app install required</span>
            </div>
          </div>

          {/* Step 2 */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 relative">
            <div className="w-10 h-10 rounded-xl bg-orange-600 flex items-center justify-center text-white font-black text-sm shadow-md shadow-orange-600/30">
              2
            </div>
            <h3 className="text-lg font-bold text-white">Direct Order to Kitchen</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Diner confirms special requests and taps 'Place Order'. Order immediately rings on the staff dashboard with an audible alarm and kitchen ticket.
            </p>
            <div className="pt-2 border-t border-slate-800/80 text-[11px] text-amber-400 font-semibold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Elapsed timers track preparation</span>
            </div>
          </div>

          {/* Step 3 */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 relative">
            <div className="w-10 h-10 rounded-xl bg-orange-600 flex items-center justify-center text-white font-black text-sm shadow-md shadow-orange-600/30">
              3
            </div>
            <h3 className="text-lg font-bold text-white">Direct Restaurant Billing</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Food is served. Diner asks for the check when finished and pays via your physical credit card machine or cash register. Table session is closed.
            </p>
            <div className="pt-2 border-t border-slate-800/80 text-[11px] text-blue-400 font-semibold flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5" />
              <span>Zero 2.5% card fees subtracted</span>
            </div>
          </div>
        </div>
      </section>

      {/* Live State Machine Simulator */}
      <section id="simulator" className="py-16 bg-slate-900/60 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Interactive Order Lifecycle</h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Click through each step below to inspect how DirectDish synchronizes diners, floor staff, and kitchen stations.
            </p>
          </div>

          {/* Step Selector Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {simulatorSteps.map((s) => (
              <button
                key={s.step}
                onClick={() => setActiveSimulatorStep(s.step)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                  activeSimulatorStep === s.step
                    ? 'bg-orange-600 text-white shadow-md shadow-orange-600/25 scale-105'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                <span>{s.title}</span>
              </button>
            ))}
          </div>

          {/* Active Step Details Card */}
          {(() => {
            const stepData = simulatorSteps.find((s) => s.step === activeSimulatorStep)!;
            return (
              <div className="max-w-3xl mx-auto bg-slate-950 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <span className="text-xs text-orange-400 font-mono font-bold">STATE TRANSITION DEMO</span>
                    <h3 className="text-xl font-black text-white">{stepData.title}</h3>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold border ${stepData.color}`}>
                    ORDER STATUS: {stepData.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800/80 space-y-1.5">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Diner View</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">{stepData.description}</p>
                  </div>

                  <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800/80 space-y-1.5">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Staff & Kitchen View</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">{stepData.staffAction}</p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-2">
                  <div className="flex justify-between text-[11px] font-bold text-slate-400">
                    <span>Order Progress</span>
                    <span>{Math.round((activeSimulatorStep / 5) * 100)}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-300"
                      style={{ width: `${(activeSimulatorStep / 5) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Stepper buttons */}
                <div className="flex items-center justify-between pt-2">
                  <button
                    disabled={activeSimulatorStep <= 1}
                    onClick={() => setActiveSimulatorStep((prev) => Math.max(1, prev - 1))}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-slate-300 disabled:opacity-40 transition"
                  >
                    &larr; Previous Stage
                  </button>

                  <button
                    disabled={activeSimulatorStep >= 5}
                    onClick={() => setActiveSimulatorStep((prev) => Math.min(5, prev + 1))}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white disabled:opacity-40 shadow-sm transition"
                  >
                    Next Stage &rarr;
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-10 text-xs text-slate-500 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-orange-600 flex items-center justify-center text-white">
                <UtensilsCrossed className="w-4 h-4" />
              </div>
              <span className="font-bold text-sm text-white">DirectDish</span>
              <span className="text-slate-600">&bull;</span>
              <span className="text-slate-400">Independent Restaurant Operations</span>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-slate-400 font-medium">
              <Link href="/r/bella-italia/t/demo-table-1" className="hover:text-white transition">Customer Menu</Link>
              <Link href="/dashboard/orders" className="hover:text-white transition">Staff Orders</Link>
              <Link href="/dashboard/tables" className="hover:text-white transition">Floor Map</Link>
              <Link href="/kitchen" className="hover:text-white transition">Kitchen KDS</Link>
              <Link href="/admin" className="hover:text-white transition">Super Admin</Link>
              <Link href="/pilot-guide" className="hover:text-white transition">Pilot Guide</Link>
            </div>
          </div>

          <div className="border-t border-slate-900 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-600 text-[11px]">
            <p>&copy; {new Date().getFullYear()} DirectDish Platform. Built for real dining rooms.</p>
            <div className="flex items-center gap-4">
              <span>Zero Card Gateway Lock-in</span>
              <span>&bull;</span>
              <span>100% Direct Settlement</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
