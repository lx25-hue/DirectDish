'use client';

import React from 'react';
import Link from 'next/link';
import {
  UtensilsCrossed,
  ArrowLeft,
  Printer,
  Smartphone,
  Volume2,
  Wifi,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Tablet,
  Check,
  Layers,
  Sparkles,
} from 'lucide-react';

export default function PilotGuidePage() {
  const checklistSections = [
    {
      category: '1. Hardware & Physical Setup',
      icon: Tablet,
      color: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
      items: [
        {
          title: 'Staff Dashboard Display',
          desc: 'Any basic Android tablet (8" or 10") or desktop PC at the counter. Open Chrome or Edge to /dashboard/orders.',
        },
        {
          title: 'Kitchen Cook Display (Optional)',
          desc: 'Mount a cheap tablet or waterproof Android monitor in the cook area pointing to /kitchen.',
        },
        {
          title: '80mm Thermal Receipt Printer',
          desc: 'Connect an ESC/POS 80mm printer via USB, Bluetooth, or LAN. Test standard browser print dialog.',
        },
        {
          title: 'Table QR Stands',
          desc: 'Download printable sheets from /dashboard/tables/manage. Insert into acrylic stands or stick to table corners.',
        },
      ],
    },
    {
      category: '2. Staff Training & Shift Briefing',
      icon: Volume2,
      color: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
      items: [
        {
          title: 'One-Time Sound Unlock',
          desc: 'Instruct head waiter to tap "Enable Sound" in the dashboard header so browser allows autoplaying alarms for new orders.',
        },
        {
          title: 'Order Acknowledgement',
          desc: 'Train staff to tap "Accept" on incoming orders to stop the alarm chime and send ticket to the kitchen queue.',
        },
        {
          title: 'Zero Gateway Payment Protocol',
          desc: 'Remind floor staff that customers will ask for their bill at the table. Staff presents physical bill and collects cash/card as usual.',
        },
        {
          title: 'Closing Table Sessions',
          desc: 'When diners leave, waiter taps "Close Table" on /dashboard/tables to release the table token for the next party.',
        },
      ],
    },
    {
      category: '3. Network Dropout & Edge Procedures',
      icon: Wifi,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      items: [
        {
          title: 'Wi-Fi Reconnection Fallback',
          desc: 'If restaurant Wi-Fi drops, the dashboard shows a red banner and automatically polls /orders/since every 5s.',
        },
        {
          title: 'Customer Offline Safety',
          desc: 'Diners retain carts in local storage. If they lose cell service, the cart button offers an instant retry with the same idempotency key.',
        },
        {
          title: 'Anti-Spam Table Lockout',
          desc: 'If 3 consecutive orders are rejected at one table, the session auto-suspends to prevent malicious prank orders.',
        },
      ],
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
              <p className="text-[10px] text-slate-400">Pilot Launch Manual</p>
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
              href="/dashboard/orders"
              className="px-4 py-1.5 rounded-xl text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white shadow-md shadow-orange-600/30 transition"
            >
              Staff Portal
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Header */}
      <section className="py-16 border-b border-slate-800/80 bg-slate-900/30">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Ready for Day 1 Restaurant Pilots</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
            Restaurant Pilot Deployment Guide
          </h1>
          <p className="text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Follow this operational playbook to deploy DirectDish in a live dining room with zero downtime, zero POS disruption, and minimal staff learning curve.
          </p>
        </div>
      </section>

      {/* Guide Content Sections */}
      <section className="py-16 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {checklistSections.map((section, idx) => {
          const Icon = section.icon;
          return (
            <div key={idx} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
              <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${section.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-bold text-white">{section.category}</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {section.items.map((item, itemIdx) => (
                  <div key={itemIdx} className="bg-slate-950 border border-slate-800/80 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-orange-500" />
                      <h3 className="font-bold text-sm text-slate-200">{item.title}</h3>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed pl-4">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {/* Emergency Contacts & Protocol Box */}
        <div className="bg-gradient-to-r from-orange-950/40 via-amber-950/30 to-slate-900 border border-orange-500/30 rounded-3xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-orange-400 font-bold text-base">
            <AlertTriangle className="w-5 h-5" />
            <span>Day 1 Golden Rule: Payment is Always Direct</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            DirectDish does not take customer card numbers or charge customer accounts. When diners stand up to pay, staff provides the standard restaurant bill as they always have. DirectDish exclusively eliminates ordering friction, cuts wait times, and provides instant kitchen ticketing.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-8 text-xs text-slate-500 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p>&copy; {new Date().getFullYear()} DirectDish Platform. Pilot Operations Guide.</p>
        </div>
      </footer>
    </div>
  );
}
