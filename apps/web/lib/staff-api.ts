import { API_BASE_URL } from './api';
import { broadcastRealtimeEvent } from './realtime-channel';

export interface StaffOrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  name: string;
  price: number; // in integer paise
  quantity: number;
  notes?: string | null;
}

export interface StaffOrderStatusLog {
  id: string;
  orderId: string;
  fromStatus: string | null;
  toStatus: string;
  changedByRole: string;
  reason?: string | null;
  createdAt: string;
}

export interface StaffOrder {
  id: string;
  restaurantId: string;
  tableId: string;
  sessionId: string;
  orderNo: number;
  status: 'NEW' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'REJECTED' | 'CANCELLED';
  subtotal: number;
  tax: number;
  total: number;
  customerName?: string | null;
  customerPhone?: string | null;
  customerNote?: string | null;
  rejectReason?: string | null;
  cancelledBy?: string | null;
  isPaid?: boolean;
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
  table?: {
    id: string;
    tableNumber: string;
  };
  items: StaffOrderItem[];
  statusLogs?: StaffOrderStatusLog[];
}

export interface LiveTableOrder {
  id: string;
  orderNo: number;
  status: string;
  total: number;
  itemsCount: number;
  customerName?: string | null;
  customerPhone?: string | null;
  isPaid?: boolean;
}

export interface LiveTableData {
  id: string;
  tableNumber: string;
  capacity: number;
  isActive: boolean;
  isOccupied: boolean;
  session: {
    id: string;
    openedAt: string;
    lastOrderAt: string;
    ordersCount: number;
  } | null;
  orders: LiveTableOrder[];
  estimatedTotal: number; // paise
}

export interface RestaurantSettingsData {
  acceptingOrders: boolean;
  autoAccept: boolean;
  taxPercent: number;
  showPricesToCustomer: boolean;
  logoUrl?: string | null;
  brandColor?: string;
  restaurantName?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  phone: string;
  role: 'OWNER' | 'MANAGER' | 'WAITER' | 'KITCHEN';
  isActive: boolean;
  createdAt?: string;
}

export interface StaffCategory {
  id: string;
  name: string;
  displayOrder: number;
  items?: StaffMenuItem[];
}

export interface StaffMenuItem {
  id: string;
  categoryId: string;
  name: string;
  description?: string | null;
  price: number; // in integer paise
  displayOrder: number;
  isAvailable: boolean;
  imageUrl?: string | null;
  category?: StaffCategory;
}

export interface StaffTable {
  id: string;
  tableNumber: string;
  capacity: number;
  isActive: boolean;
  qrToken: string;
}

/**
 * Common Authenticated Fetch Wrapper for Staff Endpoints
 */
async function staffFetch<T>(
  token: string,
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const activeRestaurantId = getActiveRestaurantId();
  const activeSlug = getActiveRestaurantSlug();
  const isBrowser = typeof window !== 'undefined';
  const url = isBrowser ? `/api${endpoint}` : `${API_BASE_URL}${endpoint}`;

  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      'x-restaurant-id': activeRestaurantId,
      'x-restaurant-slug': activeSlug,
      ...(options.headers || {}),
    },
  });

  const json = await res.json().catch(() => ({}));

  if (!res.ok || json.status === 'error' || json.success === false) {
    const errorMsg = json.message || json.error || `Request failed with status ${res.status}`;
    throw new Error(errorMsg);
  }

  return (json.data !== undefined ? json.data : json) as T;
}

// ----------------------------------------------------
// ORDERS
// ----------------------------------------------------
// DEMO ORDERS FIXTURES & LOCAL STORAGE STATE
// ----------------------------------------------------
const DEMO_STAFF_ORDERS_STORAGE_KEY = 'directdish_demo_staff_orders';

export function getActiveRestaurantId(): string {
  if (typeof window === 'undefined') return 'bella-italia';
  try {
    const raw = localStorage.getItem('directdish_staff_session') || localStorage.getItem('tablepay_staff_session');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.user?.restaurantId) return parsed.user.restaurantId;
    }
  } catch {}
  return 'bella-italia';
}

export function getActiveRestaurantSlug(): string {
  if (typeof window === 'undefined') return 'bella-italia';
  try {
    const raw = localStorage.getItem('directdish_staff_session') || localStorage.getItem('tablepay_staff_session');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.user?.restaurantSlug) return parsed.user.restaurantSlug;
      const targetId = parsed.user?.restaurantId;
      if (targetId) {
        const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
        if (adminRestsRaw) {
          const list: any[] = JSON.parse(adminRestsRaw);
          const r = list.find((item) => item.id === targetId || item.slug === targetId);
          if (r?.slug) return r.slug;
        }
        return targetId;
      }
    }
  } catch {}
  return 'bella-italia';
}

export function isDefaultDemoRestaurant(restaurantId?: string): boolean {
  const id = (restaurantId || getActiveRestaurantId()).toLowerCase();
  return id === 'bella-italia' || id === 'rest_bella_italia' || id === 'rest-1';
}

export function getDemoStaffOrders(restaurantId?: string): StaffOrder[] {
  const targetId = restaurantId || getActiveRestaurantId();
  const isDefault = isDefaultDemoRestaurant(targetId);

  if (typeof window !== 'undefined') {
    try {
      if (!isDefault) {
        // Read scoped orders for this newly created restaurant
        const scoped = localStorage.getItem(`${DEMO_STAFF_ORDERS_STORAGE_KEY}_${targetId}`);
        if (scoped) return JSON.parse(scoped);

        const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
        if (adminRestsRaw) {
          const list: any[] = JSON.parse(adminRestsRaw);
          const r = list.find((item) => item.id === targetId || item.slug === targetId);
          if (r) {
            const bySlug = localStorage.getItem(`${DEMO_STAFF_ORDERS_STORAGE_KEY}_${r.slug}`);
            if (bySlug) return JSON.parse(bySlug);
            const byId = localStorage.getItem(`${DEMO_STAFF_ORDERS_STORAGE_KEY}_${r.id}`);
            if (byId) return JSON.parse(byId);
          }
        }

        // Fresh newly registered restaurant has ZERO dummy orders
        return [];
      }

      const stored = localStorage.getItem(DEMO_STAFF_ORDERS_STORAGE_KEY);
      if (stored) {
        let orders: StaffOrder[] = JSON.parse(stored);
        let changed = false;
        // Remap any references to deleted/legacy tables (Table 6, 7, 8) to valid Tables 1-5
        orders = orders.map((o) => {
          if (o.tableId === 'tbl_7' || o.table?.tableNumber === 'Table 7') {
            changed = true;
            return { ...o, tableId: 'tbl_3', table: { id: 'tbl_3', tableNumber: 'Table 3' } };
          }
          if (o.tableId === 'tbl_8' || o.table?.tableNumber === 'Table 8') {
            changed = true;
            return { ...o, tableId: 'tbl_1', table: { id: 'tbl_1', tableNumber: 'Table 1' } };
          }
          if (o.tableId === 'tbl_6' || o.table?.tableNumber === 'Table 6') {
            changed = true;
            return { ...o, tableId: 'tbl_2', table: { id: 'tbl_2', tableNumber: 'Table 2' } };
          }
          return o;
        });
        if (changed) {
          localStorage.setItem(DEMO_STAFF_ORDERS_STORAGE_KEY, JSON.stringify(orders));
        }
        return orders;
      }
    } catch {}
  }

  if (!isDefault) return [];

  const now = Date.now();
  const initialDemoOrders: StaffOrder[] = [
    {
      id: 'demo_ord_101',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_4',
      sessionId: 'sess_4',
      orderNo: 101,
      status: 'SERVED',
      subtotal: 87000,
      tax: 4350,
      total: 91350,
      customerNote: 'Table near window, extra napkins please.',
      createdAt: new Date(now - 55 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 2 * 60 * 1000).toISOString(),
      table: { id: 'tbl_4', tableNumber: 'Table 4' },
      items: [
        {
          id: 'item_1',
          orderId: 'demo_ord_101',
          menuItemId: 'item_burrata',
          name: 'Truffle Burrata Bruschetta',
          price: 38000,
          quantity: 2,
          notes: 'Make it extra crispy with fresh basil',
        },
        {
          id: 'item_2',
          orderId: 'demo_ord_101',
          menuItemId: 'item_calamari',
          name: 'Crispy Golden Calamari',
          price: 49000,
          quantity: 1,
          notes: 'Aioli on the side',
        },
      ],
    },
    {
      id: 'demo_ord_102',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_2',
      sessionId: 'sess_2',
      orderNo: 102,
      status: 'NEW',
      subtotal: 52000,
      tax: 2600,
      total: 54600,
      createdAt: new Date(now - 6 * 60 * 1000).toISOString(), // 6 mins ago (amber alert!)
      updatedAt: new Date(now - 6 * 60 * 1000).toISOString(),
      table: { id: 'tbl_2', tableNumber: 'Table 2' },
      items: [
        {
          id: 'item_3',
          orderId: 'demo_ord_102',
          menuItemId: 'item_margherita',
          name: 'Margherita Classica D.O.P.',
          price: 52000,
          quantity: 1,
          notes: 'Well done crust',
        },
      ],
    },
    {
      id: 'demo_ord_103',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_3',
      sessionId: 'sess_3',
      orderNo: 103,
      status: 'NEW',
      subtotal: 68000,
      tax: 3400,
      total: 71400,
      createdAt: new Date(now - 11 * 60 * 1000).toISOString(), // 11 mins ago (red alert!)
      updatedAt: new Date(now - 11 * 60 * 1000).toISOString(),
      table: { id: 'tbl_3', tableNumber: 'Table 3' },
      items: [
        {
          id: 'item_4',
          orderId: 'demo_ord_103',
          menuItemId: 'item_pasta',
          name: 'Wild Mushroom Pappardelle',
          price: 68000,
          quantity: 1,
          notes: 'No garlic if possible',
        },
      ],
    },
    {
      id: 'demo_ord_104',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_1',
      sessionId: 'sess_4',
      orderNo: 104,
      status: 'ACCEPTED',
      subtotal: 75000,
      tax: 3750,
      total: 78750,
      createdAt: new Date(now - 14 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 12 * 60 * 1000).toISOString(),
      table: { id: 'tbl_1', tableNumber: 'Table 1' },
      items: [
        {
          id: 'item_5',
          orderId: 'demo_ord_104',
          menuItemId: 'item_diavola',
          name: 'Diavola Spicy Salami Pizza',
          price: 58000,
          quantity: 1,
        },
        {
          id: 'item_6',
          orderId: 'demo_ord_104',
          menuItemId: 'item_tiramisu',
          name: 'Classic Espresso Tiramisu',
          price: 35000,
          quantity: 1,
        },
      ],
    },
    {
      id: 'demo_ord_105',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_3',
      sessionId: 'sess_5',
      orderNo: 105,
      status: 'PREPARING',
      subtotal: 92000,
      tax: 4600,
      total: 96600,
      createdAt: new Date(now - 22 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 8 * 60 * 1000).toISOString(),
      table: { id: 'tbl_3', tableNumber: 'Table 3' },
      items: [
        {
          id: 'item_7',
          orderId: 'demo_ord_105',
          menuItemId: 'item_risotto',
          name: 'Saffron Seafood Risotto',
          price: 92000,
          quantity: 1,
          notes: 'Chef special presentation',
        },
      ],
    },
    {
      id: 'demo_ord_106',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_5',
      sessionId: 'sess_6',
      orderNo: 106,
      status: 'READY',
      subtotal: 42000,
      tax: 2100,
      total: 44100,
      createdAt: new Date(now - 28 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 2 * 60 * 1000).toISOString(),
      table: { id: 'tbl_5', tableNumber: 'Table 5' },
      items: [
        {
          id: 'item_8',
          orderId: 'demo_ord_106',
          menuItemId: 'item_panna',
          name: 'Vanilla Bean Panna Cotta',
          price: 42000,
          quantity: 1,
        },
      ],
    },
    // Historical orders (Yesterday)
    {
      id: 'demo_ord_095',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_1',
      sessionId: 'sess_y1',
      orderNo: 95,
      status: 'SERVED',
      subtotal: 110000,
      tax: 5500,
      total: 115500,
      createdAt: new Date(now - 26 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 25 * 3600 * 1000).toISOString(),
      table: { id: 'tbl_1', tableNumber: 'Table 1' },
      items: [
        { id: 'item_y1', orderId: 'demo_ord_095', menuItemId: 'item_diavola', name: 'Diavola Spicy Salami Pizza', price: 58000, quantity: 1 },
        { id: 'item_y2', orderId: 'demo_ord_095', menuItemId: 'item_margherita', name: 'Margherita Classica D.O.P.', price: 52000, quantity: 1 },
      ],
    },
    {
      id: 'demo_ord_096',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_3',
      sessionId: 'sess_y2',
      orderNo: 96,
      status: 'SERVED',
      subtotal: 75000,
      tax: 3750,
      total: 78750,
      createdAt: new Date(now - 28 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 27.5 * 3600 * 1000).toISOString(),
      table: { id: 'tbl_3', tableNumber: 'Table 3' },
      items: [
        { id: 'item_y3', orderId: 'demo_ord_096', menuItemId: 'item_pasta', name: 'Wild Mushroom Pappardelle', price: 68000, quantity: 1 },
        { id: 'item_y4', orderId: 'demo_ord_096', menuItemId: 'item_naan', name: 'Butter Naan', price: 8000, quantity: 2 },
      ],
    },
    {
      id: 'demo_ord_097',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_4',
      sessionId: 'sess_y3',
      orderNo: 97,
      status: 'SERVED',
      subtotal: 64000,
      tax: 3200,
      total: 67200,
      createdAt: new Date(now - 31 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 30.5 * 3600 * 1000).toISOString(),
      table: { id: 'tbl_4', tableNumber: 'Table 4' },
      items: [
        { id: 'item_y5', orderId: 'demo_ord_097', menuItemId: 'item_chicken', name: 'Butter Chicken', price: 38000, quantity: 1 },
        { id: 'item_y6', orderId: 'demo_ord_097', menuItemId: 'item_lassi', name: 'Mango Lassi', price: 16000, quantity: 2 },
      ],
    },
    // Historical orders (Past 7 Days)
    {
      id: 'demo_ord_080',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_2',
      sessionId: 'sess_7d1',
      orderNo: 80,
      status: 'SERVED',
      subtotal: 96000,
      tax: 4800,
      total: 100800,
      createdAt: new Date(now - 3 * 86400 * 1000 - 4 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 3 * 86400 * 1000 - 3.7 * 3600 * 1000).toISOString(),
      table: { id: 'tbl_2', tableNumber: 'Table 2' },
      items: [
        { id: 'item_7d1', orderId: 'demo_ord_080', menuItemId: 'item_margherita', name: 'Margherita Classica D.O.P.', price: 52000, quantity: 1 },
        { id: 'item_7d2', orderId: 'demo_ord_080', menuItemId: 'item_panna', name: 'Vanilla Bean Panna Cotta', price: 42000, quantity: 1 },
      ],
    },
    {
      id: 'demo_ord_081',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_5',
      sessionId: 'sess_7d2',
      orderNo: 81,
      status: 'SERVED',
      subtotal: 88000,
      tax: 4400,
      total: 92400,
      createdAt: new Date(now - 4 * 86400 * 1000 - 2 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 4 * 86400 * 1000 - 1.8 * 3600 * 1000).toISOString(),
      table: { id: 'tbl_5', tableNumber: 'Table 5' },
      items: [
        { id: 'item_7d3', orderId: 'demo_ord_081', menuItemId: 'item_risotto', name: 'Saffron Seafood Risotto', price: 92000, quantity: 1 },
      ],
    },
    {
      id: 'demo_ord_082',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_2',
      sessionId: 'sess_7d3',
      orderNo: 82,
      status: 'SERVED',
      subtotal: 76000,
      tax: 3800,
      total: 79800,
      createdAt: new Date(now - 5 * 86400 * 1000 - 5 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 5 * 86400 * 1000 - 4.6 * 3600 * 1000).toISOString(),
      table: { id: 'tbl_2', tableNumber: 'Table 2' },
      items: [
        { id: 'item_7d4', orderId: 'demo_ord_082', menuItemId: 'item_chicken', name: 'Butter Chicken', price: 38000, quantity: 2 },
      ],
    },
    // Historical orders (Past 30 Days)
    {
      id: 'demo_ord_060',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_3',
      sessionId: 'sess_30d1',
      orderNo: 60,
      status: 'SERVED',
      subtotal: 135000,
      tax: 6750,
      total: 141750,
      createdAt: new Date(now - 12 * 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 12 * 86400 * 1000 + 15 * 60 * 1000).toISOString(),
      table: { id: 'tbl_3', tableNumber: 'Table 3' },
      items: [
        { id: 'item_30d1', orderId: 'demo_ord_060', menuItemId: 'item_diavola', name: 'Diavola Spicy Salami Pizza', price: 58000, quantity: 2 },
        { id: 'item_30d2', orderId: 'demo_ord_060', menuItemId: 'item_lassi', name: 'Mango Lassi', price: 16000, quantity: 1 },
      ],
    },
    {
      id: 'demo_ord_061',
      restaurantId: 'rest_bella_italia',
      tableId: 'tbl_1',
      sessionId: 'sess_30d2',
      orderNo: 61,
      status: 'SERVED',
      subtotal: 104000,
      tax: 5200,
      total: 109200,
      createdAt: new Date(now - 18 * 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 18 * 86400 * 1000 + 12 * 60 * 1000).toISOString(),
      table: { id: 'tbl_1', tableNumber: 'Table 1' },
      items: [
        { id: 'item_30d3', orderId: 'demo_ord_061', menuItemId: 'item_margherita', name: 'Margherita Classica D.O.P.', price: 52000, quantity: 2 },
      ],
    },
  ];

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_STAFF_ORDERS_STORAGE_KEY, JSON.stringify(initialDemoOrders));
    } catch {}
  }
  return initialDemoOrders;
}

export function updateDemoStaffOrderStatus(
  orderId: string,
  newStatus: StaffOrder['status'],
  reason?: string
): StaffOrder {
  const targetId = getActiveRestaurantId();
  const isDefault = isDefaultDemoRestaurant(targetId);
  const current = getDemoStaffOrders(targetId);
  const idx = current.findIndex((o) => o.id === orderId);
  const now = new Date().toISOString();

  let targetOrder: StaffOrder;
  if (idx >= 0) {
    targetOrder = {
      ...current[idx],
      status: newStatus,
      rejectReason: reason || current[idx].rejectReason,
      updatedAt: now,
    };
    current[idx] = targetOrder;
  } else {
    targetOrder = {
      id: orderId,
      restaurantId: targetId,
      tableId: 'tbl_1',
      sessionId: 'sess_1',
      orderNo: 999,
      status: newStatus,
      subtotal: 40000,
      tax: 2000,
      total: 42000,
      createdAt: now,
      updatedAt: now,
      table: { id: 'tbl_1', tableNumber: 'Table 1' },
      items: [],
      rejectReason: reason,
    };
    current.unshift(targetOrder);
  }

  if (typeof window !== 'undefined') {
    try {
      if (!isDefault) {
        localStorage.setItem(`${DEMO_STAFF_ORDERS_STORAGE_KEY}_${targetId}`, JSON.stringify(current));
        const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
        if (adminRestsRaw) {
          const list: any[] = JSON.parse(adminRestsRaw);
          const r = list.find((item) => item.id === targetId || item.slug === targetId);
          if (r) {
            localStorage.setItem(`${DEMO_STAFF_ORDERS_STORAGE_KEY}_${r.slug}`, JSON.stringify(current));
            localStorage.setItem(`${DEMO_STAFF_ORDERS_STORAGE_KEY}_${r.id}`, JSON.stringify(current));
          }
        }
      } else {
        localStorage.setItem(DEMO_STAFF_ORDERS_STORAGE_KEY, JSON.stringify(current));
      }

      // Also update the order status in live tables so /dashboard/tables reflects it in real time
      const live = getDemoLiveTables(targetId);
      let liveUpdated = false;
      for (const tbl of live) {
        const orderInTable = tbl.orders.find((o) => o.id === orderId);
        if (orderInTable) {
          orderInTable.status = newStatus;
          liveUpdated = true;
        }
      }
      if (liveUpdated) {
        if (!isDefault) {
          localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${targetId}`, JSON.stringify(live));
          const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
          if (adminRestsRaw) {
            const list: any[] = JSON.parse(adminRestsRaw);
            const r = list.find((item) => item.id === targetId || item.slug === targetId);
            if (r) {
              localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${r.slug}`, JSON.stringify(live));
              localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${r.id}`, JSON.stringify(live));
            }
          }
        } else {
          localStorage.setItem(DEMO_LIVE_TABLES_KEY, JSON.stringify(live));
        }
      }

      // Sync customer-facing order store (directdish_demo_orders) so diner screens update
      const custRaw = localStorage.getItem('directdish_demo_orders');
      if (custRaw) {
        const custOrders = JSON.parse(custRaw);
        const cIdx = custOrders.findIndex((o: any) => o.id === orderId || o.orderNo === targetOrder.orderNo);
        if (cIdx >= 0) {
          custOrders[cIdx].status = newStatus;
          if (reason) custOrders[cIdx].rejectReason = reason;
          custOrders[cIdx].updatedAt = now;
          localStorage.setItem('directdish_demo_orders', JSON.stringify(custOrders));
        }
      }
    } catch {}
  }

  // Real-time broadcast to diner screens, kitchen KDS, and tables map
  broadcastRealtimeEvent({
    type: 'ORDER_UPDATED',
    order: targetOrder,
    orderId,
    status: newStatus,
    reason: reason || null,
    tableNumber: targetOrder.table?.tableNumber,
  });

  return targetOrder;
}

export async function fetchStaffOrders(
  token: string,
  query?: { status?: string; date?: string }
): Promise<StaffOrder[]> {
  const params = new URLSearchParams();
  if (query?.status) params.append('status', query.status);
  if (query?.date) params.append('date', query.date);

  const qs = params.toString() ? `?${params.toString()}` : '';
  try {
    return await staffFetch<StaffOrder[]>(token, `/orders${qs}`);
  } catch (err) {
    if (token?.startsWith('demo_') || String(err).includes('database') || String(err).includes('fetch') || String(err).includes('Failed to fetch')) {
      return getDemoStaffOrders();
    }
    throw err;
  }
}

export async function fetchStaffOrdersSince(
  token: string,
  cursor: string | null
): Promise<{ orders: StaffOrder[]; nextCursor: string | null }> {
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
  try {
    const res = await staffFetch<{ orders?: StaffOrder[]; data?: StaffOrder[]; nextCursor: string | null }>(
      token,
      `/orders/since${qs}`
    );

    return {
      orders: (res.orders || res.data || []) as StaffOrder[],
      nextCursor: res.nextCursor || null,
    };
  } catch (err) {
    if (token?.startsWith('demo_') || String(err).includes('database') || String(err).includes('fetch')) {
      return { orders: [], nextCursor: null };
    }
    throw err;
  }
}

export async function updateStaffOrderStatus(
  token: string,
  orderId: string,
  status: string,
  reason?: string
): Promise<StaffOrder> {
  // Always update local/scoped demo order first so local state and tables reflect immediately
  const demoUpdated = updateDemoStaffOrderStatus(orderId, status as StaffOrder['status'], reason);

  try {
    const res = await staffFetch<StaffOrder>(token, `/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });

    const fullOrder: StaffOrder = {
      ...demoUpdated,
      ...res,
      status: (res?.status || status) as StaffOrder['status'],
      items: res?.items && res.items.length > 0 ? res.items : demoUpdated.items || [],
      table: res?.table?.tableNumber ? res.table : demoUpdated.table || { id: 'tbl_1', tableNumber: 'Table 1' },
    };

    // Broadcast realtime event so diner screens and terminals update instantly
    broadcastRealtimeEvent({
      type: 'ORDER_UPDATED',
      order: fullOrder,
      orderId,
      status: status as any,
      reason: reason || null,
      tableNumber: fullOrder.table?.tableNumber,
    });

    return fullOrder;
  } catch (err) {
    // If remote patch failed or order is local, demoUpdated is already completely updated and broadcast
    return demoUpdated;
  }
}

// ----------------------------------------------------
// TABLES & LIVE FLOOR
// ----------------------------------------------------
const DEMO_LIVE_TABLES_KEY = 'directdish_demo_live_tables';

export function getDemoLiveTables(restaurantId?: string): LiveTableData[] {
  const targetId = restaurantId || getActiveRestaurantId();
  const isDefault = isDefaultDemoRestaurant(targetId);
  const staffTables = getDemoTables(targetId);
  const validTableIds = new Set(staffTables.map((t) => t.id));

  let storedLive: LiveTableData[] = [];
  if (typeof window !== 'undefined') {
    try {
      if (!isDefault) {
        const scoped = localStorage.getItem(`${DEMO_LIVE_TABLES_KEY}_${targetId}`);
        if (scoped) {
          storedLive = JSON.parse(scoped);
        } else {
          const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
          if (adminRestsRaw) {
            const list: any[] = JSON.parse(adminRestsRaw);
            const r = list.find((item) => item.id === targetId || item.slug === targetId);
            if (r) {
              const bySlug = localStorage.getItem(`${DEMO_LIVE_TABLES_KEY}_${r.slug}`);
              if (bySlug) storedLive = JSON.parse(bySlug);
              else {
                const byId = localStorage.getItem(`${DEMO_LIVE_TABLES_KEY}_${r.id}`);
                if (byId) storedLive = JSON.parse(byId);
              }
            }
          }
        }

        // For a new restaurant, default is 100% BLANK / FREE tables (ZERO dummy sessions or orders)
        if (storedLive.length === 0) {
          storedLive = staffTables.map((t) => ({
            id: t.id,
            tableNumber: t.tableNumber,
            capacity: t.capacity,
            isActive: true,
            isOccupied: false,
            session: null,
            orders: [],
            estimatedTotal: 0,
          }));
          localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${targetId}`, JSON.stringify(storedLive));
          return storedLive;
        }

        // Ensure alignment with staffTables
        const liveMap = new Map(storedLive.map((t) => [t.id, t]));
        return staffTables.map((st) => {
          const existing = liveMap.get(st.id);
          if (existing) {
            return {
              ...existing,
              tableNumber: st.tableNumber,
              capacity: st.capacity,
              isActive: st.isActive,
            };
          }
          return {
            id: st.id,
            tableNumber: st.tableNumber,
            capacity: st.capacity,
            isActive: st.isActive,
            isOccupied: false,
            session: null,
            orders: [],
            estimatedTotal: 0,
          };
        });
      }

      // Default demo restaurant (Bella Italia)
      const s = localStorage.getItem(DEMO_LIVE_TABLES_KEY);
      if (s) {
        storedLive = JSON.parse(s);
      }
    } catch {}
  }

  // Filter out any deleted/stale tables (e.g. legacy Table 6, 7, 8)
  storedLive = storedLive.filter((t) => validTableIds.has(t.id));

  if (storedLive.length === 0) {
    // Default initial live state across configured tables: 100% Free / Blank
    storedLive = staffTables.map((st) => ({
      id: st.id,
      tableNumber: st.tableNumber,
      capacity: st.capacity,
      isActive: st.isActive,
      isOccupied: false,
      session: null,
      orders: [],
      estimatedTotal: 0,
    }));
  }

  // Ensure full alignment with configured staff tables
  const liveMap = new Map(storedLive.map((t) => [t.id, t]));
  const fullLiveList: LiveTableData[] = staffTables.map((st) => {
    const existing = liveMap.get(st.id);
    if (existing) {
      return {
        ...existing,
        tableNumber: st.tableNumber,
        capacity: st.capacity,
        isActive: st.isActive,
      };
    }
    return {
      id: st.id,
      tableNumber: st.tableNumber,
      capacity: st.capacity,
      isActive: st.isActive,
      isOccupied: false,
      session: null,
      orders: [],
      estimatedTotal: 0,
    };
  });

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_LIVE_TABLES_KEY, JSON.stringify(fullLiveList));
    } catch {}
  }

  return fullLiveList;
}

export async function fetchLiveTables(token: string): Promise<LiveTableData[]> {
  try {
    const targetId = getActiveRestaurantId();
    const query = targetId ? `?restaurantId=${encodeURIComponent(targetId)}` : '';
    return await staffFetch<LiveTableData[]>(token, `/tables/live${query}`);
  } catch (err) {
    if (
      token?.startsWith('demo_') ||
      String(err).includes('database') ||
      String(err).includes('fetch') ||
      String(err).includes('Failed to fetch')
    ) {
      return getDemoLiveTables();
    }
    throw err;
  }
}

export async function closeTableSession(
  token: string,
  sessionId: string,
  tableId?: string
): Promise<{ id: string; status: string }> {
  try {
    if (tableId) {
      const targetId = getActiveRestaurantId();
      await staffFetch(token, `/tables/${tableId}/clear`, {
        method: 'POST',
        body: JSON.stringify({ restaurantId: targetId, markPaid: true }),
      }).catch(() => {});
    }
    return await staffFetch<{ id: string; status: string }>(token, `/sessions/${sessionId}/close`, {
      method: 'POST',
    });
  } catch (err) {
    if (token?.startsWith('demo_') || String(err).includes('database') || String(err).includes('fetch') || String(err).includes('Failed to fetch')) {
      if (typeof window !== 'undefined') {
        try {
          const targetId = getActiveRestaurantId();
          const isDefault = isDefaultDemoRestaurant(targetId);
          const live = getDemoLiveTables(targetId);
          const targetTable = live.find((t) => t.session?.id === sessionId || (tableId && t.id === tableId));
          if (targetTable) {
            targetTable.isOccupied = false;
            targetTable.session = null;
            targetTable.orders = [];
            targetTable.estimatedTotal = 0;
            if (!isDefault) {
              localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${targetId}`, JSON.stringify(live));
              const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
              if (adminRestsRaw) {
                const list: any[] = JSON.parse(adminRestsRaw);
                const r = list.find((item) => item.id === targetId || item.slug === targetId);
                if (r) {
                  localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${r.slug}`, JSON.stringify(live));
                  localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${r.id}`, JSON.stringify(live));
                }
              }
            } else {
              localStorage.setItem(DEMO_LIVE_TABLES_KEY, JSON.stringify(live));
            }
          }

          // Mark any corresponding demo orders as SERVED / Paid
          const orders = getDemoStaffOrders(targetId);
          let ordersChanged = false;
          for (const ord of orders) {
            if (
              ord.sessionId === sessionId ||
              (targetTable && (ord.tableId === targetTable.id || ord.table?.tableNumber === targetTable.tableNumber))
            ) {
              ord.status = 'SERVED';
              ord.isPaid = true;
              ord.paidAt = new Date().toISOString();
              ordersChanged = true;
            }
          }
          if (ordersChanged) {
            if (!isDefault) {
              localStorage.setItem(`${DEMO_STAFF_ORDERS_STORAGE_KEY}_${targetId}`, JSON.stringify(orders));
              const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
              if (adminRestsRaw) {
                const list: any[] = JSON.parse(adminRestsRaw);
                const r = list.find((item) => item.id === targetId || item.slug === targetId);
                if (r) {
                  localStorage.setItem(`${DEMO_STAFF_ORDERS_STORAGE_KEY}_${r.slug}`, JSON.stringify(orders));
                  localStorage.setItem(`${DEMO_STAFF_ORDERS_STORAGE_KEY}_${r.id}`, JSON.stringify(orders));
                }
              }
            } else {
              localStorage.setItem(DEMO_STAFF_ORDERS_STORAGE_KEY, JSON.stringify(orders));
            }
          }

          broadcastRealtimeEvent({
            type: 'SESSION_CLOSED',
            sessionId,
            tableNumber: targetTable?.tableNumber,
          });
          broadcastRealtimeEvent({
            type: 'TABLE_BLANKED',
            tableId: targetTable?.id,
          });
        } catch {}
      }
      return { id: sessionId, status: 'CLOSED' };
    }
    throw err;
  }
}

export async function clearLiveTable(
  token: string,
  tableId: string
): Promise<void> {
  try {
    const targetId = getActiveRestaurantId();
    await staffFetch(token, `/tables/${tableId}/clear`, {
      method: 'POST',
      body: JSON.stringify({ restaurantId: targetId, markPaid: true }),
    }).catch(() => {});
  } catch {}

  if (typeof window !== 'undefined') {
    try {
      const targetId = getActiveRestaurantId();
      const isDefault = isDefaultDemoRestaurant(targetId);
      const live = getDemoLiveTables(targetId);
      const targetTable = live.find(
        (t) =>
          t.id === tableId ||
          (t.tableNumber && tableId && t.tableNumber.toLowerCase() === tableId.toLowerCase())
      );
      if (targetTable) {
        targetTable.isOccupied = false;
        targetTable.session = null;
        targetTable.orders = [];
        targetTable.estimatedTotal = 0;
        if (!isDefault) {
          localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${targetId}`, JSON.stringify(live));
          const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
          if (adminRestsRaw) {
            const list: any[] = JSON.parse(adminRestsRaw);
            const r = list.find((item) => item.id === targetId || item.slug === targetId);
            if (r) {
              localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${r.slug}`, JSON.stringify(live));
              localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${r.id}`, JSON.stringify(live));
            }
          }
        } else {
          localStorage.setItem(DEMO_LIVE_TABLES_KEY, JSON.stringify(live));
        }

        broadcastRealtimeEvent({
          type: 'TABLE_BLANKED',
          tableId: targetTable.id,
        });
      }
    } catch {}
  }
}

export async function markStaffOrderPaid(
  token: string,
  orderId: string,
  tableId?: string,
  isPaid: boolean = true
): Promise<void> {
  // 1. Try server PATCH
  try {
    await staffFetch(token, `/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isPaid, clearTable: isPaid }),
    });
  } catch (e) {}

  if (tableId && isPaid) {
    try {
      const targetId = getActiveRestaurantId();
      await staffFetch(token, `/tables/${tableId}/clear`, {
        method: 'POST',
        body: JSON.stringify({ restaurantId: targetId, markPaid: true }),
      });
    } catch (e) {}
  }

  // 2. Synchronize local demo state
  if (typeof window !== 'undefined') {
    try {
      const targetId = getActiveRestaurantId();
      const isDefault = isDefaultDemoRestaurant(targetId);

      // Mark order paid in staff orders storage
      const orders = getDemoStaffOrders(targetId);
      const targetOrder = orders.find((o) => o.id === orderId);
      if (targetOrder) {
        targetOrder.isPaid = isPaid;
        targetOrder.paidAt = isPaid ? new Date().toISOString() : null;
        if (!isDefault) {
          localStorage.setItem(`${DEMO_STAFF_ORDERS_STORAGE_KEY}_${targetId}`, JSON.stringify(orders));
        } else {
          localStorage.setItem(DEMO_STAFF_ORDERS_STORAGE_KEY, JSON.stringify(orders));
        }
      }

      // If marked paid, immediately clear the table in live tables
      if (isPaid) {
        const live = getDemoLiveTables(targetId);
        const effectiveTableId = tableId || targetOrder?.tableId || targetOrder?.table?.id;
        const targetTable = live.find(
          (t) =>
            (effectiveTableId && t.id === effectiveTableId) ||
            (targetOrder?.table?.tableNumber &&
              t.tableNumber.toLowerCase() === targetOrder.table.tableNumber.toLowerCase()) ||
            t.orders.some((o) => o.id === orderId || (targetOrder?.orderNo && o.orderNo === targetOrder.orderNo))
        );

        if (targetTable) {
          targetTable.isOccupied = false;
          targetTable.session = null;
          targetTable.orders = [];
          targetTable.estimatedTotal = 0;
          if (!isDefault) {
            localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${targetId}`, JSON.stringify(live));
            const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
            if (adminRestsRaw) {
              const list: any[] = JSON.parse(adminRestsRaw);
              const r = list.find((item) => item.id === targetId || item.slug === targetId);
              if (r) {
                localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${r.slug}`, JSON.stringify(live));
                localStorage.setItem(`${DEMO_LIVE_TABLES_KEY}_${r.id}`, JSON.stringify(live));
              }
            }
          } else {
            localStorage.setItem(DEMO_LIVE_TABLES_KEY, JSON.stringify(live));
          }

          broadcastRealtimeEvent({
            type: 'TABLE_BLANKED',
            tableId: targetTable.id,
          });
        }
      }

      broadcastRealtimeEvent({
        type: 'ORDER_PAID',
        orderId,
        tableId,
        isPaid,
      });
      broadcastRealtimeEvent({
        type: 'ORDER_UPDATED',
        order: { id: orderId, isPaid },
      });
    } catch {}
  }
}

// ----------------------------------------------------
// TABLE MANAGEMENT — Demo Data & API
// ----------------------------------------------------
const DEMO_TABLES_KEY = 'directdish_demo_manage_tables';

export function getDemoTables(restaurantId?: string): StaffTable[] {
  const targetId = restaurantId || getActiveRestaurantId();
  const isDefault = isDefaultDemoRestaurant(targetId);

  if (typeof window !== 'undefined') {
    try {
      if (!isDefault) {
        const scoped = localStorage.getItem(`${DEMO_TABLES_KEY}_${targetId}`);
        if (scoped) return JSON.parse(scoped);

        const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
        if (adminRestsRaw) {
          const list: any[] = JSON.parse(adminRestsRaw);
          const r = list.find((item) => item.id === targetId || item.slug === targetId);
          if (r) {
            const bySlug = localStorage.getItem(`${DEMO_TABLES_KEY}_${r.slug}`);
            if (bySlug) return JSON.parse(bySlug);
            const byId = localStorage.getItem(`${DEMO_TABLES_KEY}_${r.id}`);
            if (byId) return JSON.parse(byId);

            // Generate clean blank tables for this newly created restaurant!
            const count = Number(r.tableCount) || 10;
            const generated: StaffTable[] = Array.from({ length: count }, (_, i) => ({
              id: `tbl_${r.slug}_${i + 1}`,
              tableNumber: `Table ${i + 1}`,
              capacity: 4,
              isActive: true,
              qrToken: `${r.slug}-table-${i + 1}`,
            }));
            localStorage.setItem(`${DEMO_TABLES_KEY}_${r.slug}`, JSON.stringify(generated));
            localStorage.setItem(`${DEMO_TABLES_KEY}_${r.id}`, JSON.stringify(generated));
            return generated;
          }
        }

        // Fallback default 10 blank tables
        const fallback: StaffTable[] = Array.from({ length: 10 }, (_, i) => ({
          id: `tbl_${targetId}_${i + 1}`,
          tableNumber: `Table ${i + 1}`,
          capacity: 4,
          isActive: true,
          qrToken: `${targetId}-table-${i + 1}`,
        }));
        return fallback;
      }

      const s = localStorage.getItem(DEMO_TABLES_KEY);
      if (s) {
        let parsed: StaffTable[] = JSON.parse(s);
        // Clean out legacy default tables 6, 7, 8
        const hasLegacy = parsed.some(
          (t) =>
            ['tbl_6', 'tbl_7', 'tbl_8'].includes(t.id) ||
            ['Table 6', 'Table 7', 'Table 8'].includes(t.tableNumber)
        );
        if (hasLegacy) {
          parsed = parsed.filter(
            (t) =>
              !['tbl_6', 'tbl_7', 'tbl_8'].includes(t.id) &&
              !['Table 6', 'Table 7', 'Table 8'].includes(t.tableNumber)
          );
          localStorage.setItem(DEMO_TABLES_KEY, JSON.stringify(parsed));
        }
        return parsed;
      }
    } catch {}
  }

  const initial: StaffTable[] = [
    { id: 'tbl_1', tableNumber: 'Table 1', capacity: 4, isActive: true, qrToken: 'token_tbl_01_a9f3' },
    { id: 'tbl_2', tableNumber: 'Table 2', capacity: 2, isActive: true, qrToken: 'token_tbl_02_b8e2' },
    { id: 'tbl_3', tableNumber: 'Table 3', capacity: 6, isActive: true, qrToken: 'token_tbl_03_c7d1' },
    { id: 'tbl_4', tableNumber: 'Table 4', capacity: 4, isActive: true, qrToken: 'token_tbl_04_d6c0' },
    { id: 'tbl_5', tableNumber: 'Table 5', capacity: 4, isActive: true, qrToken: 'token_tbl_05_e5b9' },
  ];
  if (typeof window !== 'undefined') {
    try { localStorage.setItem(DEMO_TABLES_KEY, JSON.stringify(initial)); } catch {}
  }
  return initial;
}

export function saveDemoTables(tables: StaffTable[], restaurantId?: string) {
  const targetId = restaurantId || getActiveRestaurantId();
  if (typeof window !== 'undefined') {
    try {
      if (!isDefaultDemoRestaurant(targetId)) {
        localStorage.setItem(`${DEMO_TABLES_KEY}_${targetId}`, JSON.stringify(tables));
        const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
        if (adminRestsRaw) {
          const list: any[] = JSON.parse(adminRestsRaw);
          const r = list.find((item) => item.id === targetId || item.slug === targetId);
          if (r) {
            localStorage.setItem(`${DEMO_TABLES_KEY}_${r.slug}`, JSON.stringify(tables));
            localStorage.setItem(`${DEMO_TABLES_KEY}_${r.id}`, JSON.stringify(tables));
          }
        }
      } else {
        localStorage.setItem(DEMO_TABLES_KEY, JSON.stringify(tables));
      }
    } catch {}
  }
}

export async function fetchAllTables(token: string): Promise<StaffTable[]> {
  try {
    return await staffFetch<StaffTable[]>(token, '/tables');
  } catch (err) {
    if (isDemoError(err, token)) return getDemoTables();
    throw err;
  }
}

export async function createTable(
  token: string,
  tableNumber: string,
  capacity: number
): Promise<StaffTable> {
  try {
    return await staffFetch<StaffTable>(token, '/tables', {
      method: 'POST',
      body: JSON.stringify({ tableNumber, capacity }),
    });
  } catch (err) {
    if (isDemoError(err, token)) {
      const tables = getDemoTables();
      const newTbl: StaffTable = {
        id: `tbl_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        tableNumber,
        capacity,
        isActive: true,
        qrToken: `token_tbl_${Math.random().toString(36).substring(2, 10)}`,
      };
      tables.push(newTbl);
      saveDemoTables(tables);
      return newTbl;
    }
    throw err;
  }
}

export async function bulkCreateTables(
  token: string,
  options: { startNumber: number; endNumber: number; prefix?: string; capacity?: number }
): Promise<StaffTable[]> {
  const { startNumber, endNumber, prefix = 'Table ', capacity = 4 } = options;
  const created: StaffTable[] = [];

  for (let i = startNumber; i <= endNumber; i++) {
    const tableNumber = `${prefix}${i}`;
    try {
      const tbl = await createTable(token, tableNumber, capacity);
      created.push(tbl);
    } catch {
      // Continue next table
    }
  }

  return created;
}

export async function regenerateTableQr(
  token: string,
  tableId: string
): Promise<StaffTable> {
  try {
    return await staffFetch<StaffTable>(token, `/tables/${tableId}/regenerate-qr`, {
      method: 'POST',
    });
  } catch (err) {
    if (isDemoError(err, token)) {
      const tables = getDemoTables();
      const idx = tables.findIndex((t) => t.id === tableId);
      if (idx >= 0) {
        tables[idx] = {
          ...tables[idx],
          qrToken: `token_tbl_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`,
        };
        saveDemoTables(tables);
        return tables[idx];
      }
      throw new Error('Table not found');
    }
    throw err;
  }
}

export async function deactivateTable(
  token: string,
  tableId: string
): Promise<StaffTable> {
  try {
    return await staffFetch<StaffTable>(token, `/tables/${tableId}/deactivate`, {
      method: 'PATCH',
    });
  } catch (err) {
    if (isDemoError(err, token)) {
      const tables = getDemoTables();
      const idx = tables.findIndex((t) => t.id === tableId);
      if (idx >= 0) {
        tables[idx] = {
          ...tables[idx],
          isActive: !tables[idx].isActive,
        };
        saveDemoTables(tables);
        return tables[idx];
      }
      throw new Error('Table not found');
    }
    throw err;
  }
}

// ----------------------------------------------------
// MENU MANAGEMENT — Demo Data
// ----------------------------------------------------
const DEMO_CATEGORIES_KEY = 'directdish_demo_categories';
const DEMO_ITEMS_KEY = 'directdish_demo_items';

export function getDemoCategories(restaurantId?: string): StaffCategory[] {
  const targetId = restaurantId || getActiveRestaurantId();
  const slug = getActiveRestaurantSlug();

  if (typeof window !== 'undefined') {
    try {
      const scopedSlug = localStorage.getItem(`${DEMO_CATEGORIES_KEY}_${slug}`);
      if (scopedSlug) {
        const parsed = JSON.parse(scopedSlug);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const scopedId = localStorage.getItem(`${DEMO_CATEGORIES_KEY}_${targetId}`);
      if (scopedId) {
        const parsed = JSON.parse(scopedId);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }

      const s = localStorage.getItem(DEMO_CATEGORIES_KEY);
      if (s) {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
  }
  const initial: StaffCategory[] = [
    { id: 'cat_starters', name: 'Starters', displayOrder: 0 },
    { id: 'cat_mains', name: 'Main Course', displayOrder: 1 },
    { id: 'cat_breads', name: 'Breads & Rice', displayOrder: 2 },
    { id: 'cat_desserts', name: 'Desserts', displayOrder: 3 },
    { id: 'cat_drinks', name: 'Beverages', displayOrder: 4 },
  ];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_CATEGORIES_KEY, JSON.stringify(initial));
      localStorage.setItem(`${DEMO_CATEGORIES_KEY}_${slug}`, JSON.stringify(initial));
      localStorage.setItem(`${DEMO_CATEGORIES_KEY}_${targetId}`, JSON.stringify(initial));
    } catch {}
  }
  return initial;
}

export function getDemoMenuItems(restaurantId?: string): StaffMenuItem[] {
  const targetId = restaurantId || getActiveRestaurantId();
  const slug = getActiveRestaurantSlug();

  if (typeof window !== 'undefined') {
    try {
      const scopedSlug = localStorage.getItem(`${DEMO_ITEMS_KEY}_${slug}`);
      if (scopedSlug) {
        const parsed = JSON.parse(scopedSlug);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const scopedId = localStorage.getItem(`${DEMO_ITEMS_KEY}_${targetId}`);
      if (scopedId) {
        const parsed = JSON.parse(scopedId);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }

      const s = localStorage.getItem(DEMO_ITEMS_KEY);
      if (s) {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
  }
  const initial: StaffMenuItem[] = [
    { id: 'item_1', categoryId: 'cat_starters', name: 'Crispy Veg Spring Rolls', description: 'Golden fried rolls with cabbage, carrot & glass noodles. Served with sweet chilli sauce.', price: 22000, displayOrder: 0, isAvailable: true, imageUrl: null },
    { id: 'item_2', categoryId: 'cat_starters', name: 'Chicken 65', description: 'Spicy deep-fried chicken with curry leaves, ginger & garlic.', price: 32000, displayOrder: 1, isAvailable: true, imageUrl: null },
    { id: 'item_3', categoryId: 'cat_starters', name: 'Paneer Tikka', description: 'Smoky cottage cheese with bell peppers, onion, and house spice marinade.', price: 28000, displayOrder: 2, isAvailable: false, imageUrl: null },
    { id: 'item_4', categoryId: 'cat_mains', name: 'Butter Chicken', description: 'Classic north-Indian tomato-cream gravy with tender chicken tikka.', price: 38000, displayOrder: 0, isAvailable: true, imageUrl: null },
    { id: 'item_5', categoryId: 'cat_mains', name: 'Palak Paneer', description: 'Spinach and cottage cheese cooked with whole spices and cream.', price: 32000, displayOrder: 1, isAvailable: true, imageUrl: null },
    { id: 'item_6', categoryId: 'cat_mains', name: 'Mutton Rogan Josh', description: 'Slow-braised Kashmiri lamb curry with aromatic whole spices.', price: 52000, displayOrder: 2, isAvailable: true, imageUrl: null },
    { id: 'item_7', categoryId: 'cat_mains', name: 'Dal Makhani', description: 'Overnight-cooked black lentils with butter and cream.', price: 26000, displayOrder: 3, isAvailable: false, imageUrl: null },
    { id: 'item_8', categoryId: 'cat_breads', name: 'Butter Naan', description: 'Soft leavened flatbread baked in tandoor, brushed with butter.', price: 8000, displayOrder: 0, isAvailable: true, imageUrl: null },
    { id: 'item_9', categoryId: 'cat_breads', name: 'Garlic Kulcha', description: 'Stuffed bread with garlic butter and fresh coriander.', price: 10000, displayOrder: 1, isAvailable: true, imageUrl: null },
    { id: 'item_10', categoryId: 'cat_breads', name: 'Steamed Basmati Rice', description: 'Aromatic long-grain basmati rice, perfectly steamed.', price: 12000, displayOrder: 2, isAvailable: true, imageUrl: null },
    { id: 'item_11', categoryId: 'cat_desserts', name: 'Gulab Jamun', description: 'Soft milk-solid dumplings in rose-scented sugar syrup.', price: 14000, displayOrder: 0, isAvailable: true, imageUrl: null },
    { id: 'item_12', categoryId: 'cat_desserts', name: 'Mango Kulfi', description: 'Dense Indian ice cream with Alphonso mango and cardamom.', price: 18000, displayOrder: 1, isAvailable: true, imageUrl: null },
    { id: 'item_13', categoryId: 'cat_drinks', name: 'Mango Lassi', description: 'Chilled yoghurt drink blended with sweet Alphonso mango pulp.', price: 16000, displayOrder: 0, isAvailable: true, imageUrl: null },
    { id: 'item_14', categoryId: 'cat_drinks', name: 'Masala Chai', description: 'Spiced black tea with ginger, cardamom, cinnamon and fresh milk.', price: 8000, displayOrder: 1, isAvailable: true, imageUrl: null },
    { id: 'item_15', categoryId: 'cat_drinks', name: 'Fresh Lime Soda', description: 'Sparkling or still, salted or sweet — your choice.', price: 9000, displayOrder: 2, isAvailable: false, imageUrl: null },
  ];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_ITEMS_KEY, JSON.stringify(initial));
      localStorage.setItem(`${DEMO_ITEMS_KEY}_${slug}`, JSON.stringify(initial));
      localStorage.setItem(`${DEMO_ITEMS_KEY}_${targetId}`, JSON.stringify(initial));
    } catch {}
  }
  return initial;
}

export function saveDemoCategories(cats: StaffCategory[], restaurantId?: string) {
  const targetId = restaurantId || getActiveRestaurantId();
  const slug = getActiveRestaurantSlug();
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_CATEGORIES_KEY, JSON.stringify(cats));
      localStorage.setItem(`${DEMO_CATEGORIES_KEY}_${slug}`, JSON.stringify(cats));
      localStorage.setItem(`${DEMO_CATEGORIES_KEY}_${targetId}`, JSON.stringify(cats));
    } catch {}
  }
}

export function saveDemoItems(items: StaffMenuItem[], restaurantId?: string) {
  const targetId = restaurantId || getActiveRestaurantId();
  const slug = getActiveRestaurantSlug();
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_ITEMS_KEY, JSON.stringify(items));
      localStorage.setItem(`${DEMO_ITEMS_KEY}_${slug}`, JSON.stringify(items));
      localStorage.setItem(`${DEMO_ITEMS_KEY}_${targetId}`, JSON.stringify(items));
    } catch {}
  }
}

function isDemoError(err: unknown, token?: string) {
  const str = String(err).toLowerCase();
  return (
    !token ||
    token.startsWith('demo_') ||
    token.startsWith('token_') ||
    str.includes('fetch') ||
    str.includes('database') ||
    str.includes('404') ||
    str.includes('500') ||
    str.includes('not found') ||
    str.includes('failed to fetch') ||
    str.includes('request failed')
  );
}

// ----------------------------------------------------
// MENU MANAGEMENT
// ----------------------------------------------------
export async function fetchCategories(token: string): Promise<StaffCategory[]> {
  try {
    return await staffFetch<StaffCategory[]>(token, '/menu/categories');
  } catch (err) {
    if (isDemoError(err, token)) return getDemoCategories();
    throw err;
  }
}

export async function createCategory(
  token: string,
  name: string,
  displayOrder: number = 0
): Promise<StaffCategory> {
  try {
    return await staffFetch<StaffCategory>(token, '/menu/categories', {
      method: 'POST',
      body: JSON.stringify({ name, displayOrder }),
    });
  } catch (err) {
    if (isDemoError(err, token)) {
      const newCat: StaffCategory = { id: `cat_${Date.now()}`, name, displayOrder };
      const cats = getDemoCategories();
      cats.push(newCat);
      saveDemoCategories(cats);
      return newCat;
    }
    throw err;
  }
}

export async function updateCategory(
  token: string,
  id: string,
  name: string,
  displayOrder?: number
): Promise<StaffCategory> {
  try {
    return await staffFetch<StaffCategory>(token, `/menu/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ name, displayOrder }),
    });
  } catch (err) {
    if (isDemoError(err, token)) {
      const cats = getDemoCategories();
      const idx = cats.findIndex(c => c.id === id);
      if (idx >= 0) {
        cats[idx] = { ...cats[idx], name, ...(displayOrder !== undefined ? { displayOrder } : {}) };
        saveDemoCategories(cats);
        return cats[idx];
      }
      throw new Error('Category not found');
    }
    throw err;
  }
}

export async function deleteCategory(token: string, id: string): Promise<{ success: boolean }> {
  try {
    return await staffFetch<{ success: boolean }>(token, `/menu/categories/${id}`, {
      method: 'DELETE',
    });
  } catch (err) {
    if (isDemoError(err, token)) {
      const cats = getDemoCategories().filter(c => c.id !== id);
      saveDemoCategories(cats);
      return { success: true };
    }
    throw err;
  }
}

export async function fetchMenuItems(token: string): Promise<StaffMenuItem[]> {
  try {
    return await staffFetch<StaffMenuItem[]>(token, '/menu/items');
  } catch (err) {
    if (isDemoError(err, token)) return getDemoMenuItems();
    throw err;
  }
}

export async function createMenuItem(
  token: string,
  item: {
    categoryId: string;
    name: string;
    description?: string | null;
    price: number;
    imageUrl?: string | null;
    displayOrder?: number;
    isAvailable?: boolean;
    isVeg?: boolean;
    restaurantId?: string;
    slug?: string;
  }
): Promise<StaffMenuItem> {
  const slug = item.slug || getActiveRestaurantSlug();
  const activeRestaurantId = item.restaurantId || getActiveRestaurantId();
  try {
    const created = await staffFetch<StaffMenuItem>(token, '/menu/items', {
      method: 'POST',
      body: JSON.stringify({
        ...item,
        restaurantId: activeRestaurantId,
        slug,
      }),
    });
    if (created) {
      const items = getDemoMenuItems();
      items.push(created);
      saveDemoItems(items);
      broadcastRealtimeEvent({ type: 'MENU_UPDATED', slug, item: created });
      return created;
    }
  } catch (err) {
    if (isDemoError(err, token)) {
      const items = getDemoMenuItems();
      const newItem: StaffMenuItem = {
        id: `item_${Date.now()}`,
        categoryId: item.categoryId,
        name: item.name,
        description: item.description ?? null,
        price: item.price,
        displayOrder: item.displayOrder ?? items.length,
        isAvailable: item.isAvailable ?? true,
        imageUrl: item.imageUrl ?? null,
      };
      items.push(newItem);
      saveDemoItems(items);
      broadcastRealtimeEvent({ type: 'MENU_UPDATED', slug, item: newItem });
      return newItem;
    }
    throw err;
  }
  const fallback = getDemoMenuItems()[0];
  return fallback;
}

export async function updateMenuItem(
  token: string,
  id: string,
  item: {
    categoryId?: string;
    name?: string;
    description?: string | null;
    price?: number;
    imageUrl?: string | null;
    displayOrder?: number;
    isAvailable?: boolean;
    isVeg?: boolean;
    restaurantId?: string;
    slug?: string;
  }
): Promise<StaffMenuItem> {
  const slug = item.slug || getActiveRestaurantSlug();
  const activeRestaurantId = item.restaurantId || getActiveRestaurantId();
  try {
    const updated = await staffFetch<StaffMenuItem>(token, `/menu/items/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...item,
        restaurantId: activeRestaurantId,
        slug,
      }),
    });
    if (updated) {
      const items = getDemoMenuItems();
      const idx = items.findIndex((i) => i.id === id);
      if (idx >= 0) {
        items[idx] = { ...items[idx], ...updated };
      } else {
        items.push(updated);
      }
      saveDemoItems(items);
      broadcastRealtimeEvent({ type: 'MENU_UPDATED', slug, item: updated });
      return updated;
    }
  } catch (err) {
    if (isDemoError(err, token)) {
      const items = getDemoMenuItems();
      const idx = items.findIndex(i => i.id === id);
      if (idx >= 0) {
        items[idx] = { ...items[idx], ...item };
        saveDemoItems(items);
        broadcastRealtimeEvent({ type: 'MENU_UPDATED', slug, item: items[idx] });
        return items[idx];
      }
      throw new Error('Item not found');
    }
    throw err;
  }
  const items = getDemoMenuItems();
  return items.find((i) => i.id === id) || items[0];
}

export async function deleteMenuItem(token: string, id: string): Promise<{ success: boolean }> {
  const slug = getActiveRestaurantSlug();
  try {
    const res = await staffFetch<{ success: boolean }>(token, `/menu/items/${id}`, {
      method: 'DELETE',
    });
    const items = getDemoMenuItems().filter(i => i.id !== id);
    saveDemoItems(items);
    broadcastRealtimeEvent({ type: 'MENU_UPDATED', slug, item: { id, deleted: true } });
    return res;
  } catch (err) {
    if (isDemoError(err, token)) {
      const items = getDemoMenuItems().filter(i => i.id !== id);
      saveDemoItems(items);
      broadcastRealtimeEvent({ type: 'MENU_UPDATED', slug, item: { id, deleted: true } });
      return { success: true };
    }
    throw err;
  }
}

export async function toggleMenuItemAvailability(
  token: string,
  id: string,
  explicitAvailable?: boolean
): Promise<StaffMenuItem> {
  const slug = getActiveRestaurantSlug();
  try {
    const items = getDemoMenuItems();
    const curr = items.find((i) => i.id === id);
    const newAvail = explicitAvailable !== undefined ? explicitAvailable : (curr ? !curr.isAvailable : false);
    const updated = await staffFetch<StaffMenuItem>(token, `/menu/items/${id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable: newAvail }),
    });
    if (updated) {
      const idx = items.findIndex((i) => i.id === id);
      if (idx >= 0) items[idx] = { ...items[idx], ...updated };
      saveDemoItems(items);
      broadcastRealtimeEvent({ type: 'MENU_UPDATED', slug, item: updated });
      return updated;
    }
  } catch (err) {
    if (isDemoError(err, token)) {
      const items = getDemoMenuItems();
      const idx = items.findIndex(i => i.id === id);
      if (idx >= 0) {
        items[idx] = { ...items[idx], isAvailable: !items[idx].isAvailable };
        saveDemoItems(items);
        broadcastRealtimeEvent({ type: 'MENU_UPDATED', slug, item: items[idx] });
        return items[idx];
      }
      throw new Error('Item not found');
    }
    throw err;
  }
  const items = getDemoMenuItems();
  return items.find((i) => i.id === id) || items[0];
}

// ----------------------------------------------------
// SETTINGS — Demo Data & API
// ----------------------------------------------------
const DEMO_SETTINGS_KEY = 'directdish_demo_settings';
const DEMO_STAFF_MEMBERS_KEY = 'directdish_demo_staff_members';

export function getDemoRestaurantSettings(restaurantId?: string): RestaurantSettingsData {
  const targetId = restaurantId || getActiveRestaurantId();
  const isDefault = isDefaultDemoRestaurant(targetId);

  if (typeof window !== 'undefined') {
    try {
      if (!isDefault) {
        const scoped = localStorage.getItem(`${DEMO_SETTINGS_KEY}_${targetId}`);
        if (scoped) return JSON.parse(scoped);
      }

      const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
      if (adminRestsRaw) {
        const list: any[] = JSON.parse(adminRestsRaw);
        const r = list.find((item) => item.id === targetId || item.slug === targetId);
        if (r) {
          const loaded: RestaurantSettingsData = {
            acceptingOrders: r.settings?.acceptingOrders ?? true,
            autoAccept: r.settings?.autoAccept ?? false,
            taxPercent: r.settings?.taxPercent ?? 5,
            showPricesToCustomer: r.settings?.showPricesToCustomer ?? true,
            logoUrl: r.settings?.logoUrl ?? null,
            brandColor: r.settings?.brandColor ?? '#EA580C',
            restaurantName: r.name || r.settings?.restaurantName || 'Restaurant',
          };
          return loaded;
        }
      }

      const s = localStorage.getItem(DEMO_SETTINGS_KEY);
      if (s) return JSON.parse(s);
    } catch {}
  }
  const initial: RestaurantSettingsData = {
    acceptingOrders: true,
    autoAccept: false,
    taxPercent: 5,
    showPricesToCustomer: true,
    logoUrl: null,
    brandColor: '#EA580C',
    restaurantName: 'Bella Italia Trattoria',
  };
  if (typeof window !== 'undefined') {
    try { localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(initial)); } catch {}
  }
  return initial;
}

export function saveDemoRestaurantSettings(settings: RestaurantSettingsData, restaurantId?: string) {
  const targetId = restaurantId || getActiveRestaurantId();
  const isDefault = isDefaultDemoRestaurant(targetId);

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(settings));
      if (!isDefault) {
        localStorage.setItem(`${DEMO_SETTINGS_KEY}_${targetId}`, JSON.stringify(settings));
      }

      const adminRestsRaw = localStorage.getItem('directdish_demo_admin_restaurants');
      if (adminRestsRaw) {
        const list: any[] = JSON.parse(adminRestsRaw);
        const r = list.find((item) => item.id === targetId || item.slug === targetId);
        if (r) {
          if (settings.restaurantName) r.name = settings.restaurantName;
          r.settings = { ...(r.settings || {}), ...settings };
          localStorage.setItem('directdish_demo_admin_restaurants', JSON.stringify(list));
        }
      }
    } catch {}
  }
}

export async function fetchRestaurantSettings(token: string): Promise<RestaurantSettingsData> {
  try {
    return await staffFetch<RestaurantSettingsData>(token, '/settings');
  } catch (err) {
    if (isDemoError(err, token)) return getDemoRestaurantSettings();
    throw err;
  }
}

export async function updateRestaurantSettings(
  token: string,
  settings: Partial<RestaurantSettingsData>
): Promise<RestaurantSettingsData> {
  try {
    const updated = await staffFetch<RestaurantSettingsData>(token, '/settings', {
      method: 'PATCH',
      body: JSON.stringify(settings),
    });
    // Sync with local demo storage as well
    const current = getDemoRestaurantSettings();
    saveDemoRestaurantSettings({ ...current, ...updated, ...settings });
    return updated;
  } catch (err) {
    if (isDemoError(err, token)) {
      const current = getDemoRestaurantSettings();
      const updated = { ...current, ...settings };
      saveDemoRestaurantSettings(updated);
      return updated;
    }
    throw err;
  }
}

// ----------------------------------------------------
// STAFF MEMBERS — Demo Data & API
// ----------------------------------------------------
export function getDemoStaffMembers(restaurantId?: string): StaffMember[] {
  const targetId = restaurantId || getActiveRestaurantId();
  const isDefault = isDefaultDemoRestaurant(targetId);

  if (typeof window !== 'undefined') {
    try {
      if (!isDefault) {
        const scoped = localStorage.getItem(`${DEMO_STAFF_MEMBERS_KEY}_${targetId}`);
        if (scoped) return JSON.parse(scoped);
      }
      const s = localStorage.getItem(DEMO_STAFF_MEMBERS_KEY);
      if (s) return JSON.parse(s);
    } catch {}
  }
  const initial: StaffMember[] = [
    { id: 'user_owner_01', name: 'Restaurant Owner', phone: '0000000000', role: 'OWNER', isActive: true, createdAt: new Date(Date.now() - 60 * 86400000).toISOString() },
    { id: 'user_manager_01', name: 'Alice Manager', phone: '0000000001', role: 'MANAGER', isActive: true, createdAt: new Date(Date.now() - 40 * 86400000).toISOString() },
    { id: 'user_waiter_01', name: 'Marco Waiter', phone: '0000000002', role: 'WAITER', isActive: true, createdAt: new Date(Date.now() - 20 * 86400000).toISOString() },
    { id: 'user_kitchen_01', name: 'Bob Chef', phone: '0000000003', role: 'KITCHEN', isActive: true, createdAt: new Date(Date.now() - 15 * 86400000).toISOString() },
  ];
  if (typeof window !== 'undefined') {
    try { localStorage.setItem(DEMO_STAFF_MEMBERS_KEY, JSON.stringify(initial)); } catch {}
  }
  return initial;
}

export function saveDemoStaffMembers(members: StaffMember[], restaurantId?: string) {
  const targetId = restaurantId || getActiveRestaurantId();
  const isDefault = isDefaultDemoRestaurant(targetId);

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_STAFF_MEMBERS_KEY, JSON.stringify(members));
      if (!isDefault) {
        localStorage.setItem(`${DEMO_STAFF_MEMBERS_KEY}_${targetId}`, JSON.stringify(members));
      }
    } catch {}
  }
}

export async function fetchStaffMembers(token: string): Promise<StaffMember[]> {
  try {
    return await staffFetch<StaffMember[]>(token, '/staff');
  } catch (err) {
    if (isDemoError(err, token)) return getDemoStaffMembers();
    throw err;
  }
}

export async function createStaffMember(
  token: string,
  member: { name: string; phone: string; role: 'OWNER' | 'MANAGER' | 'WAITER' | 'KITCHEN'; password?: string }
): Promise<StaffMember> {
  try {
    return await staffFetch<StaffMember>(token, '/staff', {
      method: 'POST',
      body: JSON.stringify(member),
    });
  } catch (err) {
    if (isDemoError(err, token)) {
      const list = getDemoStaffMembers();
      const newMember: StaffMember = {
        id: `staff_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: member.name,
        phone: member.phone,
        role: member.role,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      list.push(newMember);
      saveDemoStaffMembers(list);
      return newMember;
    }
    throw err;
  }
}

export async function toggleStaffMemberStatus(token: string, id: string): Promise<StaffMember> {
  try {
    return await staffFetch<StaffMember>(token, `/staff/${id}/status`, {
      method: 'PATCH',
    });
  } catch (err) {
    if (isDemoError(err, token)) {
      const list = getDemoStaffMembers();
      const idx = list.findIndex(m => m.id === id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], isActive: !list[idx].isActive };
        saveDemoStaffMembers(list);
        return list[idx];
      }
      throw new Error('Staff member not found');
    }
    throw err;
  }
}

export async function deleteStaffMember(token: string, id: string): Promise<{ success: boolean }> {
  try {
    return await staffFetch<{ success: boolean }>(token, `/staff/${id}`, {
      method: 'DELETE',
    });
  } catch (err) {
    if (isDemoError(err, token)) {
      const list = getDemoStaffMembers().filter(m => m.id !== id);
      saveDemoStaffMembers(list);
      return { success: true };
    }
    throw err;
  }
}
