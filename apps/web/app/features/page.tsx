'use client';

import React from 'react';
import Link from 'next/link';
import {
  UtensilsCrossed,
  ArrowLeft,
  DollarSign,
  Wifi,
  Printer,
  Volume2,
  Clock,
  ShieldCheck,
  Smartphone,
  ChefHat,
  LayoutGrid,
  Check,
  Zap,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

export default function FeaturesPage() {
  const comparisonItems = [
    {
      feature: 'Customer Onboarding',
      legacy: 'Forced app download, phone number, and SMS OTP verification before viewing food.',
      directDish: 'Instant QR scan. Menu loads in < 1 second. Zero logins, zero passwords.',
    },
    {
      feature: 'Payment Fees & Gateway Cut',
      legacy: '2.5% to 3.5% transaction fee taken per order, plus monthly gateway fees and 2-3 day payout delays.',
      directDish: '0% fee deducted. Customers pay the restaurant directly via existing cash/card POS.',
    },
    {
      feature: 'Network Failure Behavior',
      legacy: 'Payment fails mid-order, cart gets wiped out, diner gets charged twice or abandons order.',
      directDish: 'Cart saved in browser localStorage. Orders retry seamlessly with idempotency protection.',
    },
    {
      feature: 'Kitchen Communication',
      legacy: 'Silent web notifications easily missed by busy line cooks.',
      directDish: 'Audible repeating chime until acknowledged, plus 80mm thermal slip print support.',
    },
    {
      feature: 'Table Security & Spam Defense',
      legacy: 'Anyone with a URL link can spam 50 fake orders from outside the building.',
      directDish: 'Cryptographic table tokens, IP rate limits, and 3-strike table auto-suspension.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-orange-500 selection:text-white">
      {/* Navigation */}
      <header className="border-b border-slate-800/80 bg-slate-900/90 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-500 via-amber-500 to-rose-500 flex items-center justify-center shadow-lg shadow-orange-500/25">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-xl font-black tracking-tight text-white">DirectDish</span>
              <p className="text-[10px] text-slate-400">Features & Architecture</p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 transition flex items-center gap-1.5 border border-slate-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </Link>
            <Link
              href="/r/bella-italia/t/demo-table-1"
              className="px-4 py-1.5 rounded-xl text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white shadow-md shadow-orange-600/30 transition"
            >
              Try Diner Demo
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Header */}
      <section className="py-16 border-b border-slate-800/80 bg-slate-900/30">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Built Specifically for Real-World Restaurants</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
            Designed for Dining Rooms, Not Venture Capitalists.
          </h1>
          <p className="text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Most QR ordering systems force guests to install clunky apps or enter payment credentials while taking 2.5% of your food sales. DirectDish simplifies ordering and lets you keep 100% of your revenue.
          </p>
        </div>
      </section>

      {/* Feature Deep Dive Grid */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Pillar 1: Zero Payment Headaches */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <DollarSign className="w-6 h-6" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">0% Payment Gateway Deductions</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Why route table orders through expensive payment gateways when your restaurant already has a cash register or physical card POS? With DirectDish, guests place orders directly to the kitchen, and you collect payments outside the system.
            </p>
            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Zero gateway processing cuts (save 2-3% on every meal)</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Instant revenue settlement — no waiting 3 banking days for payouts</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Zero PCI compliance headaches or stored credit card liability</span>
              </li>
            </ul>
          </div>
          <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="text-xs font-bold text-slate-400">Monthly Revenue Comparison</span>
              <span className="text-xs text-emerald-400 font-bold">Annual Savings: ₹1,80,000+</span>
            </div>
            <div className="space-y-3">
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-400">
                  <span>Legacy App (2.75% Take Rate)</span>
                  <span className="text-rose-400">-₹16,500 / month</span>
                </div>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div className="bg-rose-500 h-full w-[85%]" />
                </div>
              </div>

              <div className="bg-slate-950 p-3.5 rounded-2xl border border-emerald-500/30 space-y-1">
                <div className="flex justify-between text-xs font-bold text-white">
                  <span>DirectDish Platform</span>
                  <span className="text-emerald-400">₹0 deducted / month</span>
                </div>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full w-[100%]" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Pillar 2: Flaky Wi-Fi Resiliency */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 lg:order-2 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Wifi className="w-6 h-6" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">Built for Poor Connectivity & 2G/3G Wi-Fi</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Basement dining rooms and crowded Friday nights often cause mobile connections to drop. DirectDish is designed as an ultra-lightweight Progressive Web App (under 150KB) that caches menus and preserves customer shopping carts locally.
            </p>
            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Menu stays cached in Service Worker for instant offline loads</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Cart persists in browser localStorage across page reloads</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Idempotent ordering prevents duplicate tickets on slow reconnects</span>
              </li>
            </ul>
          </div>
          <div className="lg:col-span-6 lg:order-1 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2.5 text-xs font-bold text-white border-b border-slate-800 pb-3">
              <Smartphone className="w-4 h-4 text-orange-500" />
              <span>Offline Cart Resilience Architecture</span>
            </div>
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 font-mono text-[11px] text-slate-300 space-y-2">
              <div className="text-emerald-400">// 1. Cart state persists safely in browser</div>
              <div>localStorage.setItem(&apos;directdish_cart_bella-italia_t4&apos;, items);</div>
              <div className="text-blue-400 pt-1">// 2. Auto-reconnect polling if socket drops</div>
              <div>fetchTableOrdersSince(cursor = &apos;2026-10-06T18:30:00Z_ord_14&apos;);</div>
              <div className="text-amber-400 pt-1">// 3. Idempotency guarantees single delivery</div>
              <div>POST /public/orders &#123; idempotencyKey: &quot;cart_8f3a_102&quot; &#125;</div>
            </div>
          </div>
        </div>

        {/* Pillar 3: Audible Alarms & Thermal Print */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400">
              <Volume2 className="w-6 h-6" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">Audible Alarms & 80mm Kitchen Slips</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              In a noisy kitchen, visual banners are easily overlooked. DirectDish sounds a recurring audible alarm on incoming tickets until accepted by staff, with instant 1-click thermal receipt printing.
            </p>
            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>One-time browser audio unlock ensures alarms fire automatically</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Pixel-perfect print stylesheet for standard 80mm receipt printers</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Optional &apos;Auto-print new orders&apos; toggle for busy lunch rushes</span>
              </li>
            </ul>
          </div>
          <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="text-xs font-bold text-slate-400">80mm Thermal Receipt Preview</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 font-mono text-slate-300">ESC/POS Formatted</span>
            </div>
            <div className="bg-white text-slate-900 p-4 rounded-xl font-mono text-xs space-y-2 shadow-inner border border-slate-300">
              <div className="text-center font-bold text-sm">BELLA ITALIA TRATTORIA</div>
              <div className="text-center text-[10px] border-b border-dashed border-slate-400 pb-1">KITCHEN ORDER TICKET</div>
              <div className="flex justify-between font-bold">
                <span>ORDER: #14</span>
                <span>TABLE: 4</span>
              </div>
              <div className="text-[10px] text-slate-600">TIME: 08:32 PM &bull; DINE-IN</div>
              <div className="border-b border-dashed border-slate-400 pt-1"></div>
              <div className="space-y-1 pt-1">
                <div className="flex justify-between">
                  <span>1x MARGHERITA D.O.P.</span>
                  <span>₹520</span>
                </div>
                <div className="text-[10px] text-slate-600 italic pl-3">&gt; Extra crispy crust</div>
                <div className="flex justify-between">
                  <span>1x TRUFFLE BURRATA</span>
                  <span>₹380</span>
                </div>
              </div>
              <div className="border-t border-dashed border-slate-400 pt-2 text-center text-[10px]">
                *** DIRECTDISH POS TICKET ***
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="py-16 bg-slate-900/60 border-t border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-white">DirectDish vs Traditional QR Providers</h2>
            <p className="text-xs sm:text-sm text-slate-400">See why independent restaurants are replacing heavy third-party apps.</p>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80">
                    <th className="p-4 font-bold text-slate-300 w-1/4">Feature</th>
                    <th className="p-4 font-bold text-rose-400 w-3/8">Traditional QR Apps</th>
                    <th className="p-4 font-bold text-emerald-400 w-3/8">DirectDish</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {comparisonItems.map((c, idx) => (
                    <tr key={idx} className="hover:bg-slate-900/40 transition">
                      <td className="p-4 font-bold text-white align-top">{c.feature}</td>
                      <td className="p-4 text-slate-400 align-top leading-relaxed">{c.legacy}</td>
                      <td className="p-4 text-emerald-300 font-medium align-top leading-relaxed bg-emerald-950/10">
                        {c.directDish}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Bottom */}
      <section className="py-20 text-center max-w-3xl mx-auto px-4 space-y-6">
        <h2 className="text-3xl font-black text-white">Ready to test it in action?</h2>
        <p className="text-sm text-slate-300">
          Open the customer menu or explore the live staff orders board right in your browser.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/r/bella-italia/t/demo-table-1"
            className="px-6 py-3 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs shadow-lg shadow-orange-600/30 transition flex items-center gap-2"
          >
            <Smartphone className="w-4 h-4" />
            <span>Launch Diner Demo</span>
          </Link>
          <Link
            href="/dashboard/orders"
            className="px-6 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-xs border border-slate-800 transition flex items-center gap-2"
          >
            <LayoutGrid className="w-4 h-4 text-orange-400" />
            <span>Open Staff Orders Board</span>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-8 text-xs text-slate-500 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p>&copy; {new Date().getFullYear()} DirectDish. Zero-Payment Table Ordering.</p>
        </div>
      </footer>
    </div>
  );
}
