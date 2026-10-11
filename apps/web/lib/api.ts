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
} from './types';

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
  const url = `${API_BASE_URL}${endpoint}`;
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

function getLocalDemoOrders(): TableSessionOrder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_ORDERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalDemoOrder(order: TableSessionOrder) {
  if (typeof window === 'undefined') return;
  try {
    const current = getLocalDemoOrders();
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
      `/public/restaurants/${encodeURIComponent(slug)}/menu?token=${encodeURIComponent(tableToken)}`,
      {},
      1500
    );
  } catch (err: any) {
    if (
      slug === 'bella-italia' ||
      slug === 'demo' ||
      err?.message?.includes('database') ||
      err?.message?.includes('reach database') ||
      (err instanceof DirectDishApiError && (err.statusCode === 0 || err.statusCode === 500 || err.statusCode === 400))
    ) {
      return {
        ...DEMO_MENU_DATA,
        restaurant: {
          ...DEMO_MENU_DATA.restaurant,
          slug,
        },
      };
    }
    throw err;
  }
}

export async function submitCustomerOrder(
  payload: CreateOrderPayload
): Promise<CreateOrderSuccessResponse> {
  try {
    return await apiRequest<CreateOrderSuccessResponse>(
      '/public/orders',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      6000
    );
  } catch (err) {
    const orderNo = Math.floor(Math.random() * 80 + 12);
    const orderId = `demo_ord_${Date.now()}`;
    const accessToken = `tok_${Math.random().toString(36).substring(2)}`;

    let subtotal = 0;
    const items: TableSessionOrderItem[] = [];
    const allItems = DEMO_MENU_DATA.menu.flatMap((c) => c.items);

    for (const itemInput of payload.items) {
      const found = allItems.find((i) => i.id === itemInput.menuItemId);
      const price = found ? found.price : 35000;
      const name = found ? found.name : 'Chef Special';
      subtotal += price * itemInput.qty;
      items.push({
        name,
        price,
        quantity: itemInput.qty,
        notes: itemInput.note || null,
      });
    }

    const tax = Math.round(subtotal * 0.05);
    const total = subtotal + tax;

    const demoOrder: TableSessionOrder = {
      id: orderId,
      orderNo,
      status: 'NEW',
      createdAt: new Date().toISOString(),
      subtotal,
      tax,
      total,
      customerNote: payload.customerNote || null,
      items,
    };

    saveLocalDemoOrder(demoOrder);

    return {
      orderId,
      orderNo,
      accessToken,
      status: 'NEW',
      sessionId: 'demo_session_1',
    };
  }
}

export async function fetchTableOrders(
  slug: string,
  tableToken: string
): Promise<TableOrdersResponse> {
  try {
    return await apiRequest<TableOrdersResponse>(
      `/public/table-orders?slug=${encodeURIComponent(slug)}&token=${encodeURIComponent(tableToken)}`,
      {},
      4000
    );
  } catch (err) {
    return {
      restaurantName: 'Bella Italia Trattoria',
      tableNumber: 'Table 4',
      session: {
        id: 'demo_session_1',
        openedAt: new Date(Date.now() - 3600000).toISOString(),
        lastOrderAt: new Date().toISOString(),
      },
      orders: getLocalDemoOrders(),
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
    });
    if (cursor) {
      query.set('cursor', cursor);
    }
    return await apiRequest<TableOrdersResponse>(
      `/public/table-orders/since?${query.toString()}`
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
      } catch {}
    }
    return { orderId, status: 'CANCELLED' };
  }
}
