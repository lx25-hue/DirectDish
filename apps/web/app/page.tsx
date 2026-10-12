'use client';

import React, { useState, useMemo } from 'react';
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
  Camera,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { QrScannerModal } from '@/components/QrScannerModal';

interface MenuItemPreview {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  isVeg: boolean;
}

const MENU_ITEMS: MenuItemPreview[] = [
  // Top 10 Preferred Signature Highlights (with verified crisp photography)
  {
    id: 'v2',
    name: 'Margherita D.O.P. Pizza',
    description: 'San Marzano tomato, buffalo mozzarella & sweet Italian basil',
    price: 490,
    image: 'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=600&q=80',
    isVeg: true,
  },
  {
    id: 'nv1',
    name: 'Butter Chicken Punjab',
    description: 'Tandoori smoked chicken steeped in velvety tomato makhani',
    price: 480,
    image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=600&q=80',
    isVeg: false,
  },
  {
    id: 'nv5',
    name: 'Classic Smash Cheeseburger',
    description: 'Double Angus beef patty, melted cheddar & toasted brioche',
    price: 420,
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
    isVeg: false,
  },
  {
    id: 'v3',
    name: 'Paneer Tikka Angara',
    description: 'Char-grilled cottage cheese cubes with rich tandoori spices',
    price: 360,
    image: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=600&q=80',
    isVeg: true,
  },
  {
    id: 'nv6',
    name: 'Pepperoni Supremo Pizza',
    description: 'Spicy pepperoni slices, molten mozzarella & crushed chili flakes',
    price: 550,
    image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=600&q=80',
    isVeg: false,
  },
  {
    id: 'nv4',
    name: 'Awadhi Chicken Dum Biryani',
    description: 'Fragrant saffron basmati with slow-cooked bone-in chicken',
    price: 450,
    image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=600&q=80',
    isVeg: false,
  },
  {
    id: 'v5',
    name: 'Slow-Simmered Dal Makhani',
    description: '24-hr slow cooked black lentils with churned white butter cream',
    price: 340,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=600&q=80',
    isVeg: true,
  },
  {
    id: 'nv2',
    name: 'Flame-Seared Lamb Chops',
    description: 'Rosemary garlic crusted chops with minted jus reduction',
    price: 690,
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=600&q=80',
    isVeg: false,
  },
  {
    id: 'v4',
    name: 'Wild Mushroom Risotto',
    description: 'Creamy arborio rice, porcini mushrooms & aged parmesan',
    price: 480,
    image: 'https://images.unsplash.com/photo-1633964913295-ceb43826e7c9?auto=format&fit=crop&w=600&q=80',
    isVeg: true,
  },
  {
    id: 'nv3',
    name: 'Norwegian Pan-Seared Salmon',
    description: 'Crisp salmon filet with lemon caper dill cream & asparagus',
    price: 650,
    image: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=600&q=80',
    isVeg: false,
  },

  // Next 10 Items (accessible in All via View More & their respective tabs)
  {
    id: 'v1',
    name: 'Truffle Burrata Bruschetta',
    description: 'Fresh Puglia burrata, heirloom tomatoes & aged balsamic glaze',
    price: 420,
    image: 'https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?auto=format&fit=crop&w=600&q=80',
    isVeg: true,
  },
  {
    id: 'nv7',
    name: 'Garlic Butter Tiger Prawns',
    description: 'Jumbo sea prawns sautéed in white wine garlic butter & parsley',
    price: 620,
    image: 'https://images.unsplash.com/photo-1559742811-822873691df8?auto=format&fit=crop&w=600&q=80',
    isVeg: false,
  },
  {
    id: 'v7',
    name: 'Penne All\'Arrabbiata',
    description: 'Bronze-cut penne tossed in fiery garlic tomato sauce',
    price: 390,
    image: 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=600&q=80',
    isVeg: true,
  },
  {
    id: 'nv8',
    name: 'Nashville Hot Chicken Tenders',
    description: 'Buttermilk fried crisp tenders tossed in spicy cayenne glaze',
    price: 390,
    image: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=600&q=80',
    isVeg: false,
  },
  {
    id: 'v6',
    name: 'Mediterranean Falafel Bowl',
    description: 'Crisp herb falafels, smoked hummus & organic tahini drizzle',
    price: 380,
    image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80',
    isVeg: true,
  },
  {
    id: 'nv9',
    name: 'Tandoori Murgh Roast',
    description: 'Whole clay-oven roasted chicken with Kashmiri chili marinade',
    price: 540,
    image: 'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=600&q=80',
    isVeg: false,
  },
  {
    id: 'v8',
    name: 'Crispy Avocado Tacos',
    description: 'Tempura avocado, chipotle crema & fresh pickled onion',
    price: 350,
    image: 'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=600&q=80',
    isVeg: true,
  },
  {
    id: 'nv10',
    name: 'Slow-Braised Pork Belly',
    description: 'Crispy skin glazed with star anise honey reduction & greens',
    price: 580,
    image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=600&q=80',
    isVeg: false,
  },
  {
    id: 'v9',
    name: 'Spinach & Ricotta Ravioli',
    description: 'Handcrafted pasta parcels in aromatic sage brown butter',
    price: 460,
    image: 'https://images.unsplash.com/photo-1587314168485-3236d6710814?auto=format&fit=crop&w=600&q=80',
    isVeg: true,
  },
  {
    id: 'v10',
    name: 'Garden Greek Salad',
    description: 'Kalamata olives, barrel-aged feta, bell peppers & cucumber',
    price: 320,
    image: 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=600&q=80',
    isVeg: true,
  },
];

export default function HomePage() {
  const [activeSimulatorStep, setActiveSimulatorStep] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'all' | 'non-veg' | 'veg'>('all');
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [showAllInAllTab, setShowAllInAllTab] = useState(false);

  const filteredMenuItems = useMemo(() => {
    if (activeTab === 'veg') return MENU_ITEMS.filter((item) => item.isVeg);
    if (activeTab === 'non-veg') return MENU_ITEMS.filter((item) => !item.isVeg);
    return MENU_ITEMS;
  }, [activeTab]);

  const displayedMenuItems = useMemo(() => {
    if (activeTab === 'all' && !showAllInAllTab) {
      return filteredMenuItems.slice(0, 10);
    }
    return filteredMenuItems;
  }, [activeTab, filteredMenuItems, showAllInAllTab]);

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
              </div>
              <p className="text-[10px] text-slate-400 hidden sm:block">Zero-Payment Table Ordering & Operations</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-xs sm:text-sm font-medium text-slate-300">
            <a href="#how-it-works" className="hover:text-orange-400 transition">How it Works</a>
            <a href="#simulator" className="hover:text-orange-400 transition">Live Simulator</a>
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
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(234,88,12,0.15),rgba(255,255,255,0))] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center pt-4 lg:pt-8">
            {/* Left Column: Heading, Tagline & Subtext (Shifted Left) */}
            <div className="text-left lg:col-span-7 space-y-6">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight">
                <span className="text-white">Scan the QR.</span>
                <br />
                <span className="text-orange-500">Food is here.</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed font-normal max-w-xl">
                The frictionless table ordering system built for a real restaurant.
              </p>
            </div>

            {/* Right Column: Blank QR Scanner Frame with 'Scan Here' Button at the Bottom */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="w-full max-w-sm bg-gradient-to-b from-slate-900/90 to-slate-950/90 backdrop-blur border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl shadow-orange-500/5 relative overflow-hidden flex flex-col items-center text-center">
                {/* Decorative scanner frame corners */}
                <div className="w-full aspect-square max-w-[260px] rounded-2xl bg-slate-950/80 border border-slate-800/80 p-6 relative flex flex-col items-center justify-center group">
                  {/* Subtle pulsing background glow */}
                  <div className="absolute inset-0 bg-orange-500/5 rounded-2xl animate-pulse" />

                  {/* Corner Reticles */}
                  <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-orange-500 rounded-tl-md" />
                  <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-orange-500 rounded-tr-md" />
                  <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-orange-500 rounded-bl-md" />
                  <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-orange-500 rounded-br-md" />

                  {/* Laser Scan Line Animation */}
                  <div className="absolute inset-x-4 top-4 h-0.5 bg-gradient-to-r from-transparent via-orange-500 to-transparent shadow-[0_0_12px_rgba(249,115,22,0.9)] animate-bounce" />

                  {/* Center Scanning Target / Blank QR Graphic */}
                  <div className="w-24 h-24 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-600 relative z-10 shadow-inner">
                    <QrCode className="w-14 h-14 text-slate-500/70" strokeWidth={1.5} />
                  </div>

                  <p className="text-[11px] font-semibold text-slate-400 mt-4 relative z-10 tracking-wide uppercase">
                    Point camera at table QR
                  </p>
                </div>

                {/* Scan Here Button at the Bottom */}
                <div className="w-full pt-5">
                  <button
                    onClick={() => setIsScannerOpen(true)}
                    className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-rose-600 hover:from-amber-400 hover:via-orange-500 hover:to-rose-500 text-white font-extrabold text-sm shadow-xl shadow-orange-600/30 transition flex items-center justify-center gap-2 group ring-2 ring-orange-500/30 active:scale-[0.98]"
                  >
                    <div className="w-6 h-6 rounded-lg bg-black/20 flex items-center justify-center">
                      <QrCode className="w-4 h-4 text-white group-hover:rotate-12 transition-transform" />
                    </div>
                    <span>Scan Here</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Menu Showcase with Category Filter */}
          <div className="mt-12 lg:mt-16 space-y-8">
            {/* View Switcher Filter Tabs: All, Non-veg, Veg */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">Featured Menu Highlights</h3>
                <p className="text-xs sm:text-sm text-slate-400">Crisp photos, dietary tags & instant table ordering</p>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-900/90 p-1.5 rounded-2xl border border-slate-800 text-xs sm:text-sm shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('all');
                    setShowAllInAllTab(false);
                  }}
                  className={`px-4 sm:px-5 py-2 rounded-xl font-bold transition flex items-center gap-2 ${
                    activeTab === 'all'
                      ? 'bg-orange-600 text-white shadow-md shadow-orange-600/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>All</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    activeTab === 'all' ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {MENU_ITEMS.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('non-veg');
                    setShowAllInAllTab(false);
                  }}
                  className={`px-4 sm:px-5 py-2 rounded-xl font-bold transition flex items-center gap-2 ${
                    activeTab === 'non-veg'
                      ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  <span>Non-veg</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    activeTab === 'non-veg' ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {MENU_ITEMS.filter((item) => !item.isVeg).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('veg');
                    setShowAllInAllTab(false);
                  }}
                  className={`px-4 sm:px-5 py-2 rounded-xl font-bold transition flex items-center gap-2 ${
                    activeTab === 'veg'
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span>Veg</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    activeTab === 'veg' ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {MENU_ITEMS.filter((item) => item.isVeg).length}
                  </span>
                </button>
              </div>
            </div>

            {/* Square Shaped Dish Items Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 lg:gap-5">
              {displayedMenuItems.map((item) => (
                <div
                  key={item.id}
                  className="group relative aspect-square rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 hover:border-orange-500/60 shadow-lg hover:shadow-orange-500/10 transition-all duration-300 flex flex-col justify-between p-3.5"
                >
                  {/* Square Photo filling background */}
                  <img
                    src={item.image}
                    alt={item.name}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    loading="lazy"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80';
                    }}
                  />

                  {/* Gradient dark scrim for contrast and legibility */}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-black/30 group-hover:via-slate-950/70 transition-colors pointer-events-none" />

                  {/* Top Bar inside square */}
                  <div className="relative z-10 flex items-center justify-between">
                    {/* Veg / Non-veg Badge */}
                    <div
                      className={`w-4 h-4 rounded-sm border-2 ${
                        item.isVeg ? 'border-emerald-500' : 'border-rose-500'
                      } bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-[2px] shadow`}
                      title={item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                    >
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${
                          item.isVeg ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                    </div>

                    {/* Price tag */}
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-950/85 backdrop-blur-md border border-white/10 text-orange-400 font-extrabold text-xs shadow">
                      ₹{item.price}
                    </span>
                  </div>

                  {/* Bottom Info inside square */}
                  <div className="relative z-10 space-y-1">
                    <h4 className="font-bold text-xs sm:text-sm text-white group-hover:text-orange-300 transition-colors line-clamp-1">
                      {item.name}
                    </h4>
                    <p className="text-[10px] text-slate-300 line-clamp-2 leading-tight">
                      {item.description}
                    </p>
                    <div className="pt-1 flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                        {item.isVeg ? 'Veg' : 'Non-veg'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsScannerOpen(true)}
                        className="px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold text-[10px] shadow transition flex items-center gap-1 active:scale-95"
                      >
                        <span>Add +</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* View More section for All tab */}
            {activeTab === 'all' && !showAllInAllTab && filteredMenuItems.length > 10 && (
              <div className="pt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllInAllTab(true)}
                  className="px-6 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-orange-400 hover:text-orange-300 font-bold text-xs sm:text-sm border border-slate-800 hover:border-orange-500/50 shadow-xl transition flex items-center gap-2 group"
                >
                  <span>View More (+10 Dishes)</span>
                  <ChevronDown className="w-4 h-4 group-hover:translate-y-0.5 transition" />
                </button>
              </div>
            )}
            {activeTab === 'all' && showAllInAllTab && filteredMenuItems.length > 10 && (
              <div className="pt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllInAllTab(false)}
                  className="px-5 py-2 rounded-2xl bg-slate-900/60 hover:bg-slate-800 text-slate-400 hover:text-slate-200 font-semibold text-xs border border-slate-800 transition flex items-center gap-1.5"
                >
                  <span>View Less</span>
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>



      {/* How it Works Section */}
      <section id="how-it-works" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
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
              <Link href="/privacy" className="hover:text-white transition">Privacy Policy</Link>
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

      {/* Live Table QR Scanner Modal */}
      <QrScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
      />
    </div>
  );
}
