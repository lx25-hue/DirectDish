'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Head from 'next/head';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Search,
  X,
  Languages,
  UtensilsCrossed,
  ShoppingBag,
  ArrowRight,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  ClipboardList,
  CheckCircle2,
  Clock,
  Flame,
  ChefHat,
  Ban,
} from 'lucide-react';

import {
  fetchPublicMenu,
  fetchTableOrders,
  fetchTableOrdersSince,
  cancelCustomerOrder,
  CustomerApiError,
  PublicMenuResponse,
  ApiCategory,
  ApiMenuItem,
  TableSessionOrder,
  TableSessionOrderItem,
} from '@/lib/api';
import { useCart } from '@/lib/store/use-cart-store';
import { RestaurantThemeProvider } from '@/components/RestaurantThemeProvider';
import { MenuItemCard, isItemVegetarian } from '@/components/customer/MenuItemCard';
import { ItemDetailSheet } from '@/components/customer/ItemDetailSheet';
import { CartDrawer } from '@/components/customer/CartDrawer';
import { CustomerErrorScreen } from '@/components/customer/CustomerErrorScreen';
import { DietBadge } from '@/components/customer/DietBadge';
import { Money } from '@/components/ui-kit/Money';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui-kit/StatusBadge';
import { getCustomerSocket, disconnectCustomerSocket } from '@/lib/socket';
import { subscribeRealtimeEvent } from '@/lib/realtime-channel';
import { getTranslations, SupportedLocale } from '@/lib/i18n';
import { toast } from 'sonner';

export default function CustomerMenuPage() {
  const params = useParams();
  const router = useRouter();
  const slug = (params.slug as string) || '';
  const token = (params.token as string) || '';

  // Language & i18n
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const t = useMemo(() => getTranslations(locale), [locale]);
  const shouldReduceMotion = useReducedMotion();

  // Data fetching state
  const [menuData, setMenuData] = useState<PublicMenuResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<CustomerApiError | null>(null);

  // Search, Filter & Active Category
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string>('');

  // Selected item for bottom sheet detail
  const [detailItem, setDetailItem] = useState<ApiMenuItem | null>(null);

  // Cart drawer state
  const [isCartOpen, setIsCartOpen] = useState(false);

  // View mode: 'menu' | 'active-orders'
  const [viewMode, setViewMode] = useState<'menu' | 'orders'>('menu');

  // Placed orders tracking
  const [sessionOrders, setSessionOrders] = useState<TableSessionOrder[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [orderAccessTokens, setOrderAccessTokens] = useState<Record<string, string>>({});
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const ordersCursorRef = useRef<string | null>(null);
  const categoryRefs = useRef<Record<string, HTMLElement | null>>({});

  // Connect to Zustand Cart store (persisted & isolated by restaurant slug)
  const {
    items: cartItems,
    totalItems,
    subtotalPaise,
    getItemQty,
    getItemNote,
    addItem,
    updateQty,
    setItemNote,
    clearCart,
  } = useCart(slug);

  // Register PWA Service Worker in browser
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      window.location.protocol.startsWith('http')
    ) {
      navigator.serviceWorker
        .register('/sw.js')
        .then(() => console.log('Service Worker registered'))
        .catch((err) => console.log('SW registration skipped:', err));
    }
  }, []);

  // Load customer order access tokens from localStorage
  useEffect(() => {
    if (typeof window === 'undefined' || !slug || !token) return;
    try {
      const stored = localStorage.getItem(`directdish_tokens_${slug}_${token}`);
      if (stored) {
        setOrderAccessTokens(JSON.parse(stored));
      }
    } catch {}
  }, [slug, token]);

  const saveOrderToken = useCallback(
    (orderId: string, accessToken: string) => {
      setOrderAccessTokens((prev) => {
        const next = { ...prev, [orderId]: accessToken };
        try {
          localStorage.setItem(`directdish_tokens_${slug}_${token}`, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [slug, token]
  );

  // 1. Fetch Menu from API
  const loadMenu = useCallback(async () => {
    if (!slug || !token) return;
    setIsLoading(true);
    setError(null);

    try {
      const data = await fetchPublicMenu(slug, token);
      setMenuData(data);
      if (data.menu.length > 0 && !activeCategoryId) {
        setActiveCategoryId(data.menu[0].id);
      }
    } catch (err: unknown) {
      if (err instanceof CustomerApiError) {
        setError(err);
      } else {
        setError(
          new CustomerApiError('SERVER_ERROR', t.errors.generalDesc, 500)
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [slug, token, activeCategoryId, t.errors.generalDesc]);

  useEffect(() => {
    loadMenu();

    const menuSyncTimer = setInterval(() => {
      if (slug && token) {
        fetchPublicMenu(slug, token)
          .then((data) => {
            if (data && data.menu && data.menu.length > 0) {
              setMenuData(data);
            }
          })
          .catch(() => {});
      }
    }, 8000);

    return () => clearInterval(menuSyncTimer);
  }, [loadMenu, slug, token]);

  // 2. Fetch Active Table Orders
  const loadTableOrders = useCallback(async () => {
    if (!slug || !token) return;
    try {
      const res = await fetchTableOrders(slug, token);
      if (res.session) {
        setSessionId(res.session.id);
      }
      if (res.orders) {
        const sorted = [...res.orders].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setSessionOrders(sorted);
        if (res.nextCursor) {
          ordersCursorRef.current = res.nextCursor;
        }
      }
    } catch {}
  }, [slug, token]);

  useEffect(() => {
    loadTableOrders();
  }, [loadTableOrders]);

  // 3. Realtime Socket & Polling for order status updates
  useEffect(() => {
    if (!sessionId || !token || !slug) return;

    const socket = getCustomerSocket(sessionId, token, slug);

    socket.on('connect', () => {
      setIsLiveConnected(true);
      socket.emit('join-session', { sessionId, tableToken: token, slug });
    });

    socket.on('disconnect', () => {
      setIsLiveConnected(false);
    });

    socket.on('order.updated', (order: any) => {
      setSessionOrders((prev) => {
        const idx = prev.findIndex((o) => o.id === order.id);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = { ...updated[idx], ...order };
          return updated;
        }
        return [order, ...prev];
      });
      toast.info(`Order Code: ${order.orderNo || ''} is now ${order.status}`);
    });

    socket.on('order.created', (order: any) => {
      setSessionOrders((prev) => {
        if (prev.some((o) => o.id === order.id)) return prev;
        return [order, ...prev];
      });
    });

    const poll = setInterval(async () => {
      try {
        const res = await fetchTableOrdersSince(slug, token, ordersCursorRef.current);
        if (res.orders && res.orders.length > 0) {
          setSessionOrders((prev) => {
            const merged = [...prev];
            for (const newOrd of res.orders) {
              const idx = merged.findIndex((o) => o.id === newOrd.id);
              if (idx >= 0) merged[idx] = newOrd;
              else merged.unshift(newOrd);
            }
            return merged;
          });
        }
        if (res.nextCursor) {
          ordersCursorRef.current = res.nextCursor;
        }
      } catch {}
    }, 5000);

    return () => {
      clearInterval(poll);
      disconnectCustomerSocket();
      setIsLiveConnected(false);
    };
  }, [sessionId, token, slug]);

  // Universal cross-tab/device realtime synchronization
  useEffect(() => {
    const unsub = subscribeRealtimeEvent((event) => {
      if (event.type === 'ORDER_UPDATED' && event.orderId) {
        setSessionOrders((prev) => {
          const idx = prev.findIndex((o) => o.id === event.orderId || o.orderNo === event.order?.orderNo);
          if (idx >= 0) {
            const updated = [...prev];
            updated[idx] = {
              ...updated[idx],
              status: (event.status || updated[idx].status) as any,
              rejectReason: event.reason !== undefined ? event.reason : updated[idx].rejectReason,
            };
            return updated;
          }
          return prev;
        });
        if (event.status) {
          toast.info(`Order Code: ${event.order?.orderNo || ''} is now ${event.status}`);
        }
      } else if (event.type === 'ORDER_CREATED' && event.customerOrder) {
        if (!event.slug || event.slug === slug) {
          setSessionOrders((prev) => {
            if (prev.some((o) => o.id === event.customerOrder.id)) return prev;
            return [event.customerOrder, ...prev];
          });
        }
      } else if (event.type === 'MENU_UPDATED') {
        loadMenu();
      }
    });

    return () => unsub();
  }, [slug]);

  // 4. ScrollSpy: Highlight active category on scroll
  useEffect(() => {
    if (!menuData?.menu || menuData.menu.length === 0) return;

    const handleScroll = () => {
      const scrollPosition = window.scrollY + 140; // Offset for header + sticky tabs
      const categories = menuData.menu;

      for (let i = categories.length - 1; i >= 0; i--) {
        const cat = categories[i];
        const el = categoryRefs.current[cat.id];
        if (el) {
          const top = el.offsetTop;
          if (scrollPosition >= top) {
            setActiveCategoryId(cat.id);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [menuData?.menu]);

  // Smooth scroll to category when tab is clicked
  const handleCategoryClick = (categoryId: string) => {
    setActiveCategoryId(categoryId);
    const element = categoryRefs.current[categoryId];
    if (element) {
      const yOffset = -120;
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  // Filter menu items by search query and veg-only toggle
  const filteredCategories = useMemo(() => {
    if (!menuData?.menu) return [];

    return menuData.menu
      .map((cat: ApiCategory) => {
        const filteredItems = cat.items.filter((item: ApiMenuItem) => {
          const isVeg = isItemVegetarian(item);
          if (vegOnly && !isVeg) return false;

          if (searchQuery.trim().length > 0) {
            const q = searchQuery.toLowerCase();
            const nameMatch = item.name.toLowerCase().includes(q);
            const descMatch = item.description?.toLowerCase().includes(q);
            return nameMatch || descMatch;
          }

          return true;
        });

        return {
          ...cat,
          items: filteredItems,
        };
      })
      .filter((cat) => cat.items.length > 0);
  }, [menuData?.menu, vegOnly, searchQuery]);

  // Cancel order handler (only valid while status is NEW)
  const handleCancelOrder = async (orderId: string) => {
    const accessToken = orderAccessTokens[orderId];
    if (!accessToken) {
      toast.error('Missing authorization token for this order.');
      return;
    }

    try {
      await cancelCustomerOrder(orderId, accessToken, 'Cancelled by customer');
      toast.success('Order cancelled successfully.');
      await loadTableOrders();
    } catch (err: any) {
      toast.error(err.message || 'Unable to cancel order.');
    }
  };

  const showPrices = menuData?.restaurant?.settings?.showPricesToCustomer !== false;
  const brandColor = menuData?.restaurant?.settings?.brandColor;
  const restaurantName = menuData?.restaurant?.name || 'DirectDish Restaurant';
  const tableNumber = menuData?.table?.tableNumber || '?';
  const taxPercent = menuData?.restaurant?.settings?.taxPercent || 0;

  // Flatten items for preloading index calculation
  let cumulativeItemIndex = 0;

  // Branded full-screen error states
  if (error) {
    const isClosed =
      error.code === 'RESTAURANT_CLOSED' ||
      error.message?.toLowerCase().includes('closed') ||
      error.message?.toLowerCase().includes('not accepting');

    const isInvalidQr =
      error.statusCode === 404 ||
      error.code === 'INVALID_TABLE' ||
      error.message?.toLowerCase().includes('invalid') ||
      error.message?.toLowerCase().includes('expired');

    return (
      <CustomerErrorScreen
        type={isClosed ? 'closed' : isInvalidQr ? 'invalid_qr' : 'generic'}
        restaurantName={restaurantName}
        tableNumber={tableNumber}
        brandColor={brandColor}
        customMessage={error.message}
        onRetry={loadMenu}
      />
    );
  }

  return (
    <RestaurantThemeProvider brandColor={brandColor}>
      <div className="min-h-screen bg-background text-foreground font-sans pb-32 selection:bg-primary/20">
        {/* Dynamic PWA Meta & Theme Color */}
        <head>
          <meta name="theme-color" content={brandColor || '#ea580c'} />
        </head>

        {/* ========================================================================= */}
        {/* TOP BAR: Restaurant Logo/Name, Table 7 Chip, Language Switcher            */}
        {/* ========================================================================= */}
        <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-md border-b border-border shadow-soft-xs px-4 py-3">
          <div className="max-w-md mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-black text-sm flex-shrink-0 shadow-soft-xs">
                {restaurantName.charAt(0).toUpperCase()}
              </div>

              <div className="min-w-0">
                <h1 className="font-extrabold text-base text-foreground truncate leading-tight">
                  {restaurantName}
                </h1>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-muted text-foreground border border-border">
                    {t.common.table} {tableNumber}
                  </span>
                  {isLiveConnected && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      {t.common.live}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              {/* Language Switcher Selector */}
              <div className="relative">
                <select
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as SupportedLocale)}
                  className="appearance-none pl-2.5 pr-6 py-1.5 rounded-xl bg-muted text-foreground hover:text-foreground text-xs font-bold border border-border cursor-pointer transition-colors focus:outline-none focus:ring-1 focus:ring-primary"
                  aria-label="Select language"
                >
                  <option value="en">English</option>
                  <option value="bn">বাংলা</option>
                  <option value="trp">Kokborok</option>
                </select>
                <Languages className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground" />
              </div>

              {/* View Orders Toggle Button */}
              {sessionOrders.length > 0 && (
                <Link
                  href={`/r/${slug}/t/${token}/orders`}
                  className="relative p-2 rounded-xl bg-primary/10 text-primary border border-primary/20 font-bold text-xs flex items-center gap-1 active:scale-95 transition-all"
                  aria-label="View placed orders"
                >
                  <ClipboardList className="w-4 h-4" />
                  <span className="w-4 h-4 rounded-full bg-primary text-primary-foreground text-[10px] font-black flex items-center justify-center">
                    {sessionOrders.length}
                  </span>
                </Link>
              )}
            </div>
          </div>
        </header>

        {/* ========================================================================= */}
        {/* VIEW: MENU VIEW                                                           */}
        {/* ========================================================================= */}
        <main className="max-w-md mx-auto px-4 py-3 space-y-3">
          {/* Search Bar & Veg-Only Toggle */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.restaurant.searchPlaceholder}
                className="w-full h-11 pl-10 pr-9 bg-card border border-border rounded-xl text-xs sm:text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary shadow-soft-xs"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Veg-Only Toggle with Green Dot Icon */}
            <motion.button
              whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
              onClick={() => setVegOnly(!vegOnly)}
              aria-pressed={vegOnly}
              className={`h-11 px-3.5 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all shadow-soft-xs flex-shrink-0 ${
                vegOnly
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-soft'
                  : 'bg-card text-foreground/80 border-border hover:text-foreground'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/30" />
              <span>{t.restaurant.vegOnly}</span>
            </motion.button>
          </div>

          {/* Loading Skeletons */}
          {isLoading && (
            <div className="space-y-4 pt-2">
              <div className="flex gap-2 overflow-hidden">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-9 w-24 rounded-full flex-shrink-0" />
                ))}
              </div>
              <div className="space-y-3 pt-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-2xl bg-card border border-border flex gap-3.5"
                  >
                    <Skeleton className="w-24 h-24 rounded-xl flex-shrink-0" />
                    <div className="flex-1 space-y-2 py-1">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-1/2" />
                      <div className="flex justify-between items-center pt-2">
                        <Skeleton className="h-4 w-16" />
                        <Skeleton className="h-9 w-16 rounded-xl" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sticky Horizontal Category Tabs */}
          {!isLoading && menuData?.menu && menuData.menu.length > 0 && (
            <div className="sticky top-[57px] z-30 bg-background/95 backdrop-blur-md -mx-4 px-4 py-2 border-b border-border shadow-soft-xs">
              <div className="flex gap-2 overflow-x-auto scrollbar-none pb-0.5">
                {menuData.menu.map((category) => {
                  const isActive = activeCategoryId === category.id;
                  return (
                    <motion.button
                      key={category.id}
                      whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                      onClick={() => handleCategoryClick(category.id)}
                      className={`flex-shrink-0 px-4 py-2 rounded-full text-xs font-black transition-all ${
                        isActive
                          ? 'bg-primary text-primary-foreground shadow-soft'
                          : 'bg-card text-foreground/80 border border-border hover:text-foreground'
                      }`}
                    >
                      {category.name}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Menu Categories & Item Cards */}
          {!isLoading && (
            <div className="space-y-6 pt-2">
              {filteredCategories.length === 0 ? (
                <div className="p-10 rounded-2xl bg-card border border-border text-center shadow-soft space-y-2">
                  <UtensilsCrossed className="w-10 h-10 text-muted-foreground/40 mx-auto" />
                  <h4 className="font-bold text-sm text-foreground">{t.restaurant.noDishesFound}</h4>
                  <p className="text-xs text-muted-foreground">
                    {t.restaurant.adjustFilters}
                  </p>
                </div>
              ) : (
                filteredCategories.map((category) => (
                  <section
                    key={category.id}
                    id={`category-${category.id}`}
                    ref={(el) => {
                      categoryRefs.current[category.id] = el;
                    }}
                    className="space-y-3 scroll-mt-28"
                  >
                    <div className="flex items-center justify-between px-1">
                      <h2 className="font-extrabold text-base text-foreground tracking-tight">
                        {category.name}
                      </h2>
                      <span className="text-xs font-semibold text-muted-foreground">
                        {category.items.length}{' '}
                        {category.items.length === 1 ? t.common.dish : t.common.dishes}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {category.items.map((item) => {
                        const qtyInCart = getItemQty(item.id);
                        const isPreloadPriority = cumulativeItemIndex < 4;
                        cumulativeItemIndex++;

                        return (
                          <MenuItemCard
                            key={item.id}
                            item={item}
                            qtyInCart={qtyInCart}
                            showPrice={showPrices}
                            priority={isPreloadPriority}
                            onAdd={() => addItem(item)}
                            onUpdateQty={(delta) => updateQty(item.id, delta)}
                            onSelect={() => setDetailItem(item)}
                          />
                        );
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>
          )}
        </main>

        {/* ========================================================================= */}
        {/* STICKY BOTTOM CART BAR: "2 items · ₹450 View cart →"                      */}
        {/* ========================================================================= */}
        <AnimatePresence>
          {totalItems > 0 && viewMode === 'menu' && (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { y: 90, opacity: 0 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { y: 90, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="fixed bottom-0 inset-x-0 z-40 p-3 sm:p-4 bg-card/95 backdrop-blur-md border-t border-border shadow-soft-xl"
            >
              <div className="max-w-md mx-auto">
                <Button
                  onClick={() => setIsCartOpen(true)}
                  className="w-full h-12 sm:h-14 rounded-2xl font-black text-sm sm:text-base flex items-center justify-between px-4 sm:px-5 shadow-soft-lg hover:shadow-soft-xl active:scale-[0.99] transition-all"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-black">
                      {totalItems} {totalItems === 1 ? t.cart.item : t.cart.items}
                    </span>
                    {showPrices && (
                      <>
                        <span className="opacity-60">·</span>
                        <Money paise={subtotalPaise} />
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1 font-black text-xs sm:text-sm pl-2">
                    <span>{t.cart.viewCart}</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </div>
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ========================================================================= */}
        {/* ITEM DETAIL BOTTOM SHEET                                                  */}
        {/* ========================================================================= */}
        <ItemDetailSheet
          item={detailItem}
          isOpen={!!detailItem}
          onClose={() => setDetailItem(null)}
          currentQty={detailItem ? getItemQty(detailItem.id) : 0}
          initialNote={detailItem ? getItemNote(detailItem.id) : ''}
          showPrice={showPrices}
          onSave={(qty, note) => {
            if (!detailItem) return;
            const currentQty = getItemQty(detailItem.id);
            if (currentQty === 0) {
              addItem(detailItem, note);
              if (qty > 1) {
                updateQty(detailItem.id, qty - 1);
              }
            } else {
              const delta = qty - currentQty;
              if (delta !== 0) updateQty(detailItem.id, delta);
              setItemNote(detailItem.id, note);
            }
          }}
        />

        {/* ========================================================================= */}
        {/* CART DRAWER BOTTOM SHEET                                                  */}
        {/* ========================================================================= */}
        <CartDrawer
          slug={slug}
          tableToken={token}
          tableNumber={tableNumber}
          isOpen={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          showPrice={showPrices}
          taxPercent={taxPercent}
          onOrderSuccess={(orderId, orderNo, accessToken) => {
            saveOrderToken(orderId, accessToken);
            router.push(`/r/${slug}/t/${token}/orders`);
          }}
        />
      </div>
    </RestaurantThemeProvider>
  );
}
