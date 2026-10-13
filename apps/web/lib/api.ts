import {
  OrderStatus,
  PublicMenuResponse,
  CreateOrderPayload,
  CreateOrderSuccessResponse,
  TableOrdersResponse,
  TableSessionOrder,
  TableSessionOrderItem,
  AuthResponse,
  AuthTokens,
  StaffUser,
  ApiCategory,
} from './types';
import { broadcastRealtimeEvent } from './realtime-channel';

export * from './types';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const AUTH_STORAGE_KEY = 'directdish_staff_session';
const LEGACY_AUTH_STORAGE_KEY = 'tablepay_staff_session';

/**
 * Custom typed API Error that carries the backend error code, HTTP status, and details.
 */
export class DirectDishApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 400,
    public details?: any
  ) {
    super(message);
    this.name = 'DirectDishApiError';
  }
}

// Backwards compatibility alias
export { DirectDishApiError as CustomerApiError };

function getStoredTokens(): AuthTokens | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      localStorage.getItem(AUTH_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed.tokens || (parsed.token ? { accessToken: parsed.token, refreshToken: '' } : null);
  } catch {
    return null;
  }
}

function updateStoredTokens(tokens: AuthTokens) {
  if (typeof window === 'undefined') return;
  try {
    const raw =
      localStorage.getItem(AUTH_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_AUTH_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    parsed.tokens = tokens;
    parsed.token = tokens.accessToken;
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(parsed));
  } catch {}
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const tokens = getStoredTokens();
      if (!tokens?.refreshToken) return null;

      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: tokens.refreshToken }),
      });

      if (!res.ok) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem(AUTH_STORAGE_KEY);
          localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
        }
        return null;
      }

      const json = await res.json();
      const newTokens: AuthTokens = json.data?.tokens || json.tokens || json.data;
      if (newTokens?.accessToken) {
        updateStoredTokens(newTokens);
        return newTokens.accessToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Core Universal API Client
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  timeoutMs = 12000,
  isStaffRoute = false
): Promise<T> {
  const isBrowser = typeof window !== 'undefined';
  const url = isBrowser ? `/api${endpoint}` : `${API_BASE_URL}${endpoint}`;
  const tokens = getStoredTokens();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (tokens?.accessToken) {
    headers['Authorization'] = `Bearer ${tokens.accessToken}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers,
    });

    // Handle token expiration & automatic refresh for staff routes
    if (response.status === 401 && isStaffRoute && tokens?.refreshToken) {
      const newAccessToken = await refreshAccessToken();
      if (newAccessToken) {
        headers['Authorization'] = `Bearer ${newAccessToken}`;
        response = await fetch(url, {
          ...options,
          signal: controller.signal,
          headers,
        });
      }
    }

    clearTimeout(timeoutId);

    let data: any;
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      const code =
        data?.code ||
        data?.error?.code ||
        (response.status === 404
          ? 'NOT_FOUND'
          : response.status === 401
          ? 'UNAUTHORIZED'
          : response.status === 403
          ? 'FORBIDDEN'
          : 'SERVER_ERROR');

      const message =
        data?.message ||
        data?.error?.message ||
        `Request failed with status ${response.status}`;

      throw new DirectDishApiError(code, message, response.status, data);
    }

    return (data.data !== undefined ? data.data : data) as T;
  } catch (err: unknown) {
    clearTimeout(timeoutId);

    if (err instanceof DirectDishApiError) {
      throw err;
    }

    if (
      typeof err === 'object' &&
      err !== null &&
      (err as any).name === 'AbortError'
    ) {
      throw new DirectDishApiError(
        'TIMEOUT',
        'Request timed out. Please check your connection and tap retry.',
        408
      );
    }

    throw new DirectDishApiError(
      'NO_INTERNET',
      'Unable to connect to the server. Please check your internet connection.',
      0
    );
  }
}

/* ========================================================================= */
/* DEMO FALLBACK FIXTURES & LOCAL STORAGE STATE (FOR INSTANT PREVIEW)         */
/* ========================================================================= */

export const DEMO_MENU_DATA: PublicMenuResponse = {
  restaurant: {
    name: 'Bella Italia Trattoria',
    slug: 'bella-italia',
    settings: {
      acceptingOrders: true,
      autoAccept: false,
      taxPercent: 5,
      showPricesToCustomer: true,
      brandColor: '#ea580c',
    },
  },
  table: {
    tableNumber: 'Table 4',
    capacity: 4,
  },
  menu: [
    {
      id: 'cat_starters',
      name: 'Starters & Antipasti',
      displayOrder: 1,
      items: [
        {
          id: 'item_burrata',
          name: 'Truffle Burrata Bruschetta',
          description:
            'Charred artisan sourdough, creamy pugliese burrata, heirloom cherry tomatoes, cold-pressed olive oil & fresh basil.',
          price: 38000,
          displayOrder: 1,
          isAvailable: true,
          isVeg: true,
          imageUrl:
            'https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?auto=format&fit=crop&w=600&q=80',
        },
        {
          id: 'item_calamari',
          name: 'Crispy Golden Calamari',
          description:
            'Tender flash-fried squid rings seasoned with sea salt & paprika, served with caper-lemon garlic aioli.',
          price: 49000,
          displayOrder: 2,
          isAvailable: true,
          isVeg: false,
          imageUrl:
            'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=600&q=80',
        },
      ],
    },
    {
      id: 'cat_pizzas',
      name: 'Woodfired Neapolitan Pizza',
      displayOrder: 2,
      items: [
        {
          id: 'item_margherita',
          name: 'Margherita Classica D.O.P.',
          description:
            'San Marzano tomato sauce, fior di latte mozzarella, sweet basil, and extra virgin olive oil.',
          price: 52000,
          displayOrder: 1,
          isAvailable: true,
          isVeg: true,
          imageUrl:
            'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=600&q=80',
        },
        {
          id: 'item_diavola',
          name: 'Diavola Spicy Salami',
          description:
            'Spicy calabrese salame, smoked scamorza, crushed chili flakes, and fresh oregano.',
          price: 64000,
          displayOrder: 2,
          isAvailable: true,
          isVeg: false,
          imageUrl:
            'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=600&q=80',
        },
      ],
    },
    {
      id: 'cat_desserts',
      name: 'Desserts & Beverages',
      displayOrder: 3,
      items: [
        {
          id: 'item_tiramisu',
          name: 'Classic Venetian Tiramisu',
          description:
            'Espresso-soaked savoiardi ladyfingers layered with velvety mascarpone cream and dusted with Dutch cocoa.',
          price: 32000,
          displayOrder: 1,
          isAvailable: true,
          isVeg: true,
          imageUrl:
            'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=600&q=80',
        },
      ],
    },
  ],
};

const LOCAL_STORAGE_ORDERS_KEY = 'directdish_demo_orders';
const DEMO_STAFF_ORDERS_STORAGE_KEY = 'directdish_demo_staff_orders';
const DEMO_LIVE_TABLES_KEY = 'directdish_demo_live_tables';
const DEMO_CATEGORIES_KEY = 'directdish_demo_categories';
const DEMO_ITEMS_KEY = 'directdish_demo_items';
const DEMO_ADMIN_RESTAURANTS_KEY = 'directdish_demo_admin_restaurants';

/**
 * Robust Table Token parser - resolves table numbers like "table-1", "tbl_2", "spicy-table-5", etc.
 */
export function parseTableNumberFromToken(token: string): { tableNumber: string; numeric: number } {
  if (!token) return { tableNumber: 'Table 1', numeric: 1 };
  const cleanToken = decodeURIComponent(token).trim();

  const match =
    cleanToken.match(/table[-_]?(\d+)/i) ||
    cleanToken.match(/t[-_]?(\d+)/i) ||
    cleanToken.match(/(\d+)/);

  if (match && match[1]) {
    const num = parseInt(match[1], 10);
    return { tableNumber: `Table ${num}`, numeric: num };
  }

  const clean = cleanToken.replace(/[-_]/g, ' ').trim();
  const title = clean.charAt(0).toUpperCase() + clean.slice(1);
  return { tableNumber: title.startsWith('Table') ? title : `Table ${title}`, numeric: 1 };
}

/**
 * Dynamic Restaurant Resolver - matches registered restaurant from Super Admin or formats slug
 */
export function resolveRestaurantMeta(slug: string): {
  name: string;
  slug: string;
  settings: {
    acceptingOrders: boolean;
    autoAccept: boolean;
    taxPercent: number;
    showPricesToCustomer: boolean;
    brandColor?: string;
  };
} {
  const cleanSlug = (slug || 'demo').toLowerCase().trim();

  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(DEMO_ADMIN_RESTAURANTS_KEY);
      if (stored) {
        const list = JSON.parse(stored);
        const found = list.find((r: any) => r.slug?.toLowerCase() === cleanSlug);
        if (found) {
          return {
            name: found.name,
            slug: found.slug,
            settings: {
              acceptingOrders: found.settings?.acceptingOrders ?? true,
              autoAccept: found.settings?.autoAccept ?? false,
              taxPercent: Number(found.settings?.taxPercent) || 5,
              showPricesToCustomer: found.settings?.showPricesToCustomer ?? true,
              brandColor: found.settings?.brandColor || '#ea580c',
            },
          };
        }
      }
    } catch {}
  }

  if (cleanSlug === 'bella-italia') {
    return {
      name: 'Bella Italia Trattoria',
      slug: 'bella-italia',
      settings: {
        acceptingOrders: true,
        autoAccept: false,
        taxPercent: 5,
        showPricesToCustomer: true,
        brandColor: '#ea580c',
      },
    };
  }

  if (cleanSlug === 'golden-wok') {
    return {
      name: 'The Golden Wok',
      slug: 'golden-wok',
      settings: {
        acceptingOrders: true,
        autoAccept: true,
        taxPercent: 5,
        showPricesToCustomer: true,
        brandColor: '#f59e0b',
      },
    };
  }

  if (cleanSlug === 'bluefin-sushi') {
    return {
      name: 'Bluefin Sushi Lounge',
      slug: 'bluefin-sushi',
      settings: {
        acceptingOrders: false,
        autoAccept: false,
        taxPercent: 5,
        showPricesToCustomer: true,
        brandColor: '#0ea5e9',
      },
    };
  }

  if (cleanSlug === 'dhaba-express') {
    return {
      name: 'Dhaba Express',
      slug: 'dhaba-express',
      settings: {
        acceptingOrders: true,
        autoAccept: false,
        taxPercent: 5,
        showPricesToCustomer: true,
        brandColor: '#16a34a',
      },
    };
  }

  // Dynamic formatting from slug (e.g. "spicy-bite" -> "Spicy Bite")
  const formattedName = cleanSlug
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ') || 'DirectDish Dining';

  return {
    name: formattedName,
    slug: cleanSlug,
    settings: {
      acceptingOrders: true,
      autoAccept: false,
      taxPercent: 5,
      showPricesToCustomer: true,
      brandColor: '#ea580c',
    },
  };
}

/**
 * Resolves live menu categories and items for the restaurant with exact availability & pricing
 */
export function resolvePublicMenuCategories(slug: string): ApiCategory[] {
  if (typeof window !== 'undefined') {
    try {
      const cleanSlug = (slug || 'demo').toLowerCase().trim();

      // 1. Try tenant-scoped store first
      let storedCategories = localStorage.getItem(`${DEMO_CATEGORIES_KEY}_${cleanSlug}`);
      let storedItems = localStorage.getItem(`${DEMO_ITEMS_KEY}_${cleanSlug}`);

      if (!storedCategories || !storedItems) {
        const adminRestsRaw = localStorage.getItem(DEMO_ADMIN_RESTAURANTS_KEY);
        if (adminRestsRaw) {
          const list: any[] = JSON.parse(adminRestsRaw);
          const r = list.find((item: any) => item.slug === cleanSlug || item.id === cleanSlug);
          if (r) {
            storedCategories = storedCategories || localStorage.getItem(`${DEMO_CATEGORIES_KEY}_${r.id}`);
            storedItems = storedItems || localStorage.getItem(`${DEMO_ITEMS_KEY}_${r.id}`);
          }
        }
      }

      // 2. Fall back to shared demo categories & items
      if (!storedCategories) storedCategories = localStorage.getItem(DEMO_CATEGORIES_KEY);
      if (!storedItems) storedItems = localStorage.getItem(DEMO_ITEMS_KEY);

      if (storedCategories && storedItems) {
        const categories = JSON.parse(storedCategories);
        const items = JSON.parse(storedItems);

        if (Array.isArray(categories) && categories.length > 0) {
          const mapped = categories
            .map((cat: any) => ({
              id: cat.id,
              name: cat.name,
              displayOrder: cat.displayOrder ?? 0,
              items: (items || [])
                .filter((it: any) => it.categoryId === cat.id)
                .map((it: any) => ({
                  id: it.id,
                  name: it.name,
                  description: it.description || null,
                  price: it.price || 0,
                  displayOrder: it.displayOrder ?? 0,
                  isAvailable: it.isAvailable !== false,
                  isVeg:
                    it.isVeg !== undefined
                      ? it.isVeg
                      : !it.name.toLowerCase().includes('chicken') &&
                        !it.name.toLowerCase().includes('mutton') &&
                        !it.name.toLowerCase().includes('fish') &&
                        !it.name.toLowerCase().includes('calamari') &&
                        !it.name.toLowerCase().includes('salami'),
                  imageUrl: it.imageUrl || null,
                })),
            }))
            .filter((c: any) => c.items.length > 0);

          if (mapped.length > 0) {
            return mapped;
          }
        }
      }
    } catch {}
  }

  return DEMO_MENU_DATA.menu;
}

function getLocalDemoOrders(slug?: string, tableNumber?: string): TableSessionOrder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_ORDERS_KEY);
    const all: any[] = raw ? JSON.parse(raw) : [];
    if (!slug && !tableNumber) return all;

    return all.filter((o) => {
      const matchSlug = !slug || !o.slug || o.slug.toLowerCase() === slug.toLowerCase();
      const matchTable = !tableNumber || !o.tableNumber || o.tableNumber === tableNumber;
      return matchSlug && matchTable;
    });
  } catch {
    return [];
  }
}

function saveLocalDemoOrder(order: TableSessionOrder & { slug?: string; tableNumber?: string }) {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_ORDERS_KEY);
    const current: any[] = raw ? JSON.parse(raw) : [];
    const updated = [order, ...current];
    localStorage.setItem(LOCAL_STORAGE_ORDERS_KEY, JSON.stringify(updated));
  } catch {}
}

/* ========================================================================= */
/* PUBLIC / CUSTOMER API METHODS                                             */
/* ========================================================================= */

export async function fetchPublicMenu(
  slug: string,
  tableToken: string
): Promise<PublicMenuResponse> {
  try {
    return await apiRequest<PublicMenuResponse>(
      `/public/restaurants/${encodeURIComponent(slug)}/menu?token=${encodeURIComponent(tableToken)}&_t=${Date.now()}`,
      { cache: 'no-store' },
      6000
    );
  } catch (err: any) {
    const { tableNumber } = parseTableNumberFromToken(tableToken);
    const restaurantMeta = resolveRestaurantMeta(slug);
    const menuCategories = resolvePublicMenuCategories(slug);

    return {
      restaurant: {
        name: restaurantMeta.name,
        slug: restaurantMeta.slug,
        settings: restaurantMeta.settings,
      },
      table: {
        tableNumber: tableNumber,
        capacity: 4,
        isOccupied: false,
      },
      menu: menuCategories,
    };
  }
}

export async function submitCustomerOrder(
  payload: CreateOrderPayload
): Promise<CreateOrderSuccessResponse> {
  try {
    const res = await apiRequest<CreateOrderSuccessResponse>(
      '/public/orders',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      6000
    );

    const { tableNumber, numeric } = parseTableNumberFromToken(payload.tableToken);
    const orderItems = ((res as any).items || payload.items).map((it: any, idx: number) => ({
      id: `item_${res.orderId}_${idx}`,
      orderId: res.orderId,
      menuItemId: it.menuItemId,
      name: it.name || 'Dish',
      price: it.price || 0,
      quantity: it.quantity || it.qty || 1,
      notes: it.notes || it.note || null,
    }));

    // Broadcast across all terminals/screens
    broadcastRealtimeEvent({
      type: 'ORDER_CREATED',
      order: {
        id: res.orderId,
        restaurantId: `rest_${payload.slug}`,
        tableId: `tbl_${numeric}`,
        sessionId: res.sessionId || `sess_${res.orderId}`,
        orderNo: res.orderNo,
        status: 'NEW',
        subtotal: (res as any).subtotal || (res as any).total || 0,
        tax: (res as any).tax || 0,
        total: (res as any).total || 0,
        customerName: payload.customerName || null,
        customerPhone: payload.customerPhone || null,
        customerNote: payload.customerNote || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        table: { id: `tbl_${numeric}`, tableNumber },
        items: orderItems,
      },
      customerOrder: {
        id: res.orderId,
        orderNo: res.orderNo,
        status: 'NEW',
        createdAt: new Date().toISOString(),
        subtotal: (res as any).subtotal || (res as any).total || 0,
        tax: (res as any).tax || 0,
        total: (res as any).total || 0,
        customerName: payload.customerName || null,
        customerPhone: payload.customerPhone || null,
        customerNote: payload.customerNote || null,
        items: orderItems.map((it: any) => ({
          name: it.name,
          price: it.price,
          quantity: it.quantity,
          notes: it.notes,
        })),
      },
      slug: payload.slug,
      tableToken: payload.tableToken,
      tableNumber,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
    });

    return res;
  } catch (err) {
    const { tableNumber, numeric } = parseTableNumberFromToken(payload.tableToken);
    const restaurantMeta = resolveRestaurantMeta(payload.slug);
    const menuCategories = resolvePublicMenuCategories(payload.slug);
    const allItems = menuCategories.flatMap((c) => c.items);

    const orderNo = Math.floor(1000 + Math.random() * 9000);
    const orderId = `demo_ord_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`;
    const accessToken = `tok_${Math.random().toString(36).substring(2)}`;

    let subtotal = 0;
    const items: TableSessionOrderItem[] = [];

    for (const itemInput of payload.items) {
      const found = allItems.find((i) => i.id === itemInput.menuItemId);
      const price = found ? found.price : 25000;
      const name = found ? found.name : 'Chef Special';
      subtotal += price * itemInput.qty;
      items.push({
        name,
        price,
        quantity: itemInput.qty,
        notes: itemInput.note || null,
      });
    }

    const taxRate = (restaurantMeta.settings.taxPercent || 5) / 100;
    const tax = Math.round(subtotal * taxRate);
    const total = subtotal + tax;

    const demoOrder: TableSessionOrder = {
      id: orderId,
      orderNo,
      status: 'NEW',
      createdAt: new Date().toISOString(),
      subtotal,
      tax,
      total,
      customerName: payload.customerName || null,
      customerPhone: payload.customerPhone || null,
      customerNote: payload.customerNote || null,
      items,
    };

    // 1. Save in Customer orders store scoped by slug and table
    saveLocalDemoOrder({ ...demoOrder, slug: payload.slug, tableNumber });

    // 2. Synchronize into Staff orders store so Manager panel & Kitchen KDS see it instantly
    const staffOrder = {
      id: orderId,
      restaurantId: `rest_${payload.slug}`,
      tableId: `tbl_${numeric}`,
      sessionId: `sess_${payload.slug}_${numeric}`,
      orderNo,
      status: 'NEW' as const,
      subtotal,
      tax,
      total,
      customerName: payload.customerName || null,
      customerPhone: payload.customerPhone || null,
      customerNote: payload.customerNote || null,
      createdAt: demoOrder.createdAt,
      updatedAt: demoOrder.createdAt,
      table: {
        id: `tbl_${numeric}`,
        tableNumber: tableNumber,
      },
      items: items.map((it, idx) => ({
        id: `item_${orderId}_${idx}`,
        orderId,
        menuItemId: payload.items[idx]?.menuItemId || `item_${idx}`,
        name: it.name,
        price: it.price,
        quantity: it.quantity,
        notes: it.notes,
      })),
    };

    if (typeof window !== 'undefined') {
      try {
        const slug = payload.slug;
        const isDefault = slug === 'bella-italia';

        // 1. Update scoped staff orders for this restaurant
        const scopedStaffKey = `${DEMO_STAFF_ORDERS_STORAGE_KEY}_${slug}`;
        const rawScopedStaff = localStorage.getItem(scopedStaffKey);
        const scopedOrders = rawScopedStaff ? JSON.parse(rawScopedStaff) : [];
        scopedOrders.unshift(staffOrder);
        localStorage.setItem(scopedStaffKey, JSON.stringify(scopedOrders));

        // Also mirror by restaurant ID if known from admin restaurants
        const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
        if (adminRestsRaw) {
          const list: any[] = JSON.parse(adminRestsRaw);
          const r = list.find((item: any) => item.slug === slug || item.id === slug);
          if (r) {
            localStorage.setItem(`${DEMO_STAFF_ORDERS_STORAGE_KEY}_${r.id}`, JSON.stringify(scopedOrders));
          }
        }

        // If default demo restaurant, also write to the global key
        if (isDefault) {
          const storedStaff = localStorage.getItem(DEMO_STAFF_ORDERS_STORAGE_KEY);
          const staffOrders = storedStaff ? JSON.parse(storedStaff) : [];
          staffOrders.unshift(staffOrder);
          localStorage.setItem(DEMO_STAFF_ORDERS_STORAGE_KEY, JSON.stringify(staffOrders));
        }

        // 2. Update scoped live table status so the scanned table becomes occupied in real time
        const scopedLiveKey = `${DEMO_LIVE_TABLES_KEY}_${slug}`;
        const rawScopedLive = localStorage.getItem(scopedLiveKey);
        let liveTables = rawScopedLive ? JSON.parse(rawScopedLive) : [];
        let targetTbl = liveTables.find(
          (t: any) => t.tableNumber === tableNumber || t.id === `tbl_${numeric}` || t.id === `tbl_${slug}_${numeric}`
        );
        if (!targetTbl) {
          targetTbl = {
            id: `tbl_${slug}_${numeric}`,
            tableNumber,
            capacity: 4,
            isActive: true,
            isOccupied: true,
            session: null,
            orders: [],
            estimatedTotal: 0,
          };
          liveTables.push(targetTbl);
        }
        targetTbl.isOccupied = true;
        if (!targetTbl.session) {
          targetTbl.session = {
            id: staffOrder.sessionId,
            openedAt: demoOrder.createdAt,
            lastOrderAt: demoOrder.createdAt,
            ordersCount: 1,
          };
        } else {
          targetTbl.session.lastOrderAt = demoOrder.createdAt;
          targetTbl.session.ordersCount = (targetTbl.session.ordersCount || 0) + 1;
        }
        targetTbl.orders.unshift({
          id: orderId,
          orderNo,
          status: 'NEW',
          total,
          itemsCount: items.reduce((s, it) => s + it.quantity, 0),
          customerName: payload.customerName || null,
          customerPhone: payload.customerPhone || null,
        });
        targetTbl.estimatedTotal = (targetTbl.estimatedTotal || 0) + total;
        localStorage.setItem(scopedLiveKey, JSON.stringify(liveTables));

        if (adminRestsRaw) {
          const list: any[] = JSON.parse(adminRestsRaw);
          const r = list.find((item: any) => item.slug === slug || item.id === slug);
          if (r) {
            localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${r.id}`, JSON.stringify(liveTables));
          }
        }

        if (isDefault) {
          localStorage.setItem(DEMO_LIVE_TABLES_KEY, JSON.stringify(liveTables));
        }
      } catch {}
    }

    // 3. Emit real-time broadcast across all open browser windows, tabs, and terminals
    broadcastRealtimeEvent({
      type: 'ORDER_CREATED',
      order: staffOrder,
      customerOrder: demoOrder,
      slug: payload.slug,
      tableToken: payload.tableToken,
      tableNumber,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
    });

    return {
      orderId,
      orderNo,
      accessToken,
      status: 'NEW',
      sessionId: staffOrder.sessionId,
    };
  }
}

export async function fetchTableOrders(
  slug: string,
  tableToken: string
): Promise<TableOrdersResponse> {
  try {
    return await apiRequest<TableOrdersResponse>(
      `/public/table-orders?slug=${encodeURIComponent(slug)}&token=${encodeURIComponent(tableToken)}&_t=${Date.now()}`,
      { cache: 'no-store' },
      6000
    );
  } catch (err) {
    const { tableNumber, numeric } = parseTableNumberFromToken(tableToken);
    const restaurantMeta = resolveRestaurantMeta(slug);
    const matchingOrders = getLocalDemoOrders(slug, tableNumber);

    return {
      restaurantName: restaurantMeta.name,
      tableNumber: tableNumber,
      session: {
        id: `sess_${slug}_${numeric}`,
        openedAt: matchingOrders.length > 0 ? matchingOrders[matchingOrders.length - 1].createdAt : new Date().toISOString(),
        lastOrderAt: matchingOrders.length > 0 ? matchingOrders[0].createdAt : new Date().toISOString(),
      },
      orders: matchingOrders,
      nextCursor: null,
    };
  }
}

export async function fetchTableOrdersSince(
  slug: string,
  tableToken: string,
  cursor?: string | null
): Promise<TableOrdersResponse> {
  try {
    const query = new URLSearchParams({
      slug,
      token: tableToken,
      _t: String(Date.now()),
    });
    if (cursor) {
      query.set('cursor', cursor);
    }
    return await apiRequest<TableOrdersResponse>(
      `/public/table-orders/since?${query.toString()}`,
      { cache: 'no-store' },
      6000
    );
  } catch {
    return await fetchTableOrders(slug, tableToken);
  }
}

export async function cancelCustomerOrder(
  orderId: string,
  accessToken: string,
  reason?: string
): Promise<{ orderId: string; status: string }> {
  try {
    return await apiRequest<{ orderId: string; status: string }>(
      `/public/orders/${encodeURIComponent(orderId)}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ accessToken, reason }),
      }
    );
  } catch {
    if (typeof window !== 'undefined') {
      try {
        const current = getLocalDemoOrders();
        const updated = current.map((o) =>
          o.id === orderId
            ? { ...o, status: 'CANCELLED' as const, cancelledBy: 'CUSTOMER' }
            : o
        );
        localStorage.setItem(LOCAL_STORAGE_ORDERS_KEY, JSON.stringify(updated));

        // Update staff orders as well
        const staffRaw = localStorage.getItem(DEMO_STAFF_ORDERS_STORAGE_KEY);
        if (staffRaw) {
          const staffOrders = JSON.parse(staffRaw);
          const sIdx = staffOrders.findIndex((o: any) => o.id === orderId);
          if (sIdx >= 0) {
            staffOrders[sIdx].status = 'CANCELLED';
            staffOrders[sIdx].cancelledBy = 'CUSTOMER';
            localStorage.setItem(DEMO_STAFF_ORDERS_STORAGE_KEY, JSON.stringify(staffOrders));
          }
        }
      } catch {}
    }

    broadcastRealtimeEvent({
      type: 'ORDER_UPDATED',
      orderId,
      status: 'CANCELLED',
      reason: reason || 'Cancelled by customer',
    });

    return { orderId, status: 'CANCELLED' };
  }
}
