'use client';

import { API_BASE_URL } from './api';

export interface AdminRestaurant {
  id: string;
  name: string;
  slug: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  tableCount: number;
  totalOrders: number;
  ordersToday: number;
  openSessions: number;
  lastActivityAt: string;
  estimatedRevenue: number; // in paise
  owner?: {
    id: string;
    name: string;
    phone: string;
    email?: string;
    password?: string;
  } | null;
  settings?: {
    taxPercent: number;
    autoAccept: boolean;
    acceptingOrders: boolean;
    showPricesToCustomer: boolean;
    ownerPassword?: string;
  };
}

export interface AdminAuditLog {
  id: string;
  action: string;
  userName: string;
  targetType: string;
  targetId?: string | null;
  metadata?: any;
  createdAt: string;
}

const DEMO_ADMIN_RESTAURANTS_KEY = 'directdish_demo_admin_restaurants';
const DEMO_ADMIN_AUDIT_LOGS_KEY = 'directdish_demo_admin_audit_logs';

export function getDemoAdminRestaurants(): AdminRestaurant[] {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(DEMO_ADMIN_RESTAURANTS_KEY);
      if (stored) return JSON.parse(stored);
    } catch {}
  }

  const initial: AdminRestaurant[] = [
    {
      id: 'rest-1',
      name: 'Bella Italia Trattoria',
      slug: 'bella-italia',
      phone: '+91 00000 00000',
      isActive: true,
      createdAt: new Date(Date.now() - 35 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 60000).toISOString(),
      tableCount: 16,
      totalOrders: 542,
      ordersToday: 28,
      openSessions: 5,
      lastActivityAt: new Date(Date.now() - 4 * 60000).toISOString(),
      estimatedRevenue: 48500000,
      owner: { id: 'usr-1', name: 'Roberto Owner', phone: '0000000000' },
      settings: { taxPercent: 5, autoAccept: false, acceptingOrders: true, showPricesToCustomer: true },
    },
    {
      id: 'rest-2',
      name: 'The Golden Wok',
      slug: 'golden-wok',
      phone: '+91 00000 00001',
      isActive: true,
      createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 15 * 60000).toISOString(),
      tableCount: 12,
      totalOrders: 310,
      ordersToday: 18,
      openSessions: 3,
      lastActivityAt: new Date(Date.now() - 12 * 60000).toISOString(),
      estimatedRevenue: 28400000,
      owner: { id: 'usr-2', name: 'Li Wei', phone: '0000000001' },
      settings: { taxPercent: 5, autoAccept: true, acceptingOrders: true, showPricesToCustomer: true },
    },
    {
      id: 'rest-3',
      name: 'Bluefin Sushi Lounge',
      slug: 'bluefin-sushi',
      phone: '+91 00000 00002',
      isActive: false,
      createdAt: new Date(Date.now() - 60 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      tableCount: 8,
      totalOrders: 85,
      ordersToday: 0,
      openSessions: 0,
      lastActivityAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      estimatedRevenue: 9800000,
      owner: { id: 'usr-3', name: 'Kenji Sato', phone: '0000000002' },
      settings: { taxPercent: 5, autoAccept: false, acceptingOrders: false, showPricesToCustomer: true },
    },
    {
      id: 'rest-4',
      name: 'Dhaba Express',
      slug: 'dhaba-express',
      phone: '+91 00000 00003',
      isActive: true,
      createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 30 * 60000).toISOString(),
      tableCount: 14,
      totalOrders: 195,
      ordersToday: 22,
      openSessions: 4,
      lastActivityAt: new Date(Date.now() - 8 * 60000).toISOString(),
      estimatedRevenue: 16500000,
      owner: { id: 'usr-4', name: 'Harpreet Singh', phone: '0000000003' },
      settings: { taxPercent: 5, autoAccept: false, acceptingOrders: true, showPricesToCustomer: true },
    },
  ];

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_ADMIN_RESTAURANTS_KEY, JSON.stringify(initial));
    } catch {}
  }
  return initial;
}

export function saveDemoAdminRestaurants(list: AdminRestaurant[]) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_ADMIN_RESTAURANTS_KEY, JSON.stringify(list));
    } catch {}
  }
}

export function getDemoAdminAuditLogs(): AdminAuditLog[] {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(DEMO_ADMIN_AUDIT_LOGS_KEY);
      if (stored) return JSON.parse(stored);
    } catch {}
  }

  const initial: AdminAuditLog[] = [
    {
      id: 'log-1',
      action: 'ONBOARD_RESTAURANT_WIZARD',
      userName: 'Super Admin',
      targetType: 'RESTAURANT',
      targetId: 'rest-1',
      metadata: { name: 'Bella Italia Trattoria', tables: 16, owner: 'Roberto Owner' },
      createdAt: new Date(Date.now() - 25 * 60000).toISOString(),
    },
    {
      id: 'log-2',
      action: 'BULK_CREATE_TABLES',
      userName: 'Super Admin',
      targetType: 'RESTAURANT',
      targetId: 'rest-2',
      metadata: { count: 12, prefix: 'Table ' },
      createdAt: new Date(Date.now() - 18 * 60000).toISOString(),
    },
    {
      id: 'log-3',
      action: 'TOGGLE_RESTAURANT_STATUS',
      userName: 'Super Admin',
      targetType: 'RESTAURANT',
      targetId: 'rest-3',
      metadata: { name: 'Bluefin Sushi Lounge', newStatus: 'DISABLED' },
      createdAt: new Date(Date.now() - 10 * 60000).toISOString(),
    },
  ];

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_ADMIN_AUDIT_LOGS_KEY, JSON.stringify(initial));
    } catch {}
  }
  return initial;
}

export function recordDemoAuditLog(action: string, targetType: string, targetId: string, metadata: any) {
  const logs = getDemoAdminAuditLogs();
  const newLog: AdminAuditLog = {
    id: `log-${Date.now()}`,
    action,
    userName: 'Super Admin',
    targetType,
    targetId,
    metadata,
    createdAt: new Date().toISOString(),
  };
  logs.unshift(newLog);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEMO_ADMIN_AUDIT_LOGS_KEY, JSON.stringify(logs.slice(0, 100)));
    } catch {}
  }
}

// ----------------------------------------------------
// Super Admin API Functions
// ----------------------------------------------------

function isDemoError(err: unknown, token?: string) {
  return true;
}

export async function fetchAdminRestaurants(token: string): Promise<AdminRestaurant[]> {
  try {
    const res = await fetch('/api/admin/restaurants', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const json = await res.json();
      const serverData: AdminRestaurant[] = json.data || json || [];
      const localData = getDemoAdminRestaurants();
      
      // Merge: keep local creations and overlay server data
      const map = new Map<string, AdminRestaurant>();
      for (const r of localData) {
        map.set(r.slug || r.id, r);
      }
      for (const r of serverData) {
        const key = r.slug || r.id;
        const existing = map.get(key);
        map.set(key, existing ? { ...existing, ...r } : r);
      }
      const merged = Array.from(map.values());
      saveDemoAdminRestaurants(merged);
      return merged;
    }
  } catch (err) {
    console.warn('fetchAdminRestaurants fallback to local storage:', err);
  }
  return getDemoAdminRestaurants();
}

export async function toggleAdminRestaurantStatus(
  token: string,
  id: string,
  isActive: boolean
): Promise<AdminRestaurant> {
  try {
    const res = await fetch(`/api/admin/restaurants/${id}/toggle-status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isActive }),
    });
    if (!res.ok) throw new Error('Failed to toggle status');
    const json = await res.json();
    return json.data;
  } catch (err) {
    if (isDemoError(err, token)) {
      const list = getDemoAdminRestaurants();
      const idx = list.findIndex((r) => r.id === id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], isActive, updatedAt: new Date().toISOString() };
        saveDemoAdminRestaurants(list);
        recordDemoAuditLog('TOGGLE_RESTAURANT_STATUS', 'RESTAURANT', id, {
          name: list[idx].name,
          isActive,
        });
        return list[idx];
      }
      throw new Error('Restaurant not found');
    }
    throw err;
  }
}

export async function resetAdminOwnerPassword(
  token: string,
  restaurantId: string,
  newPassword: string
): Promise<{ success: boolean; message: string }> {
  try {
    const res = await fetch(`/api/admin/restaurants/${restaurantId}/reset-owner-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ newPassword }),
    });
    if (!res.ok) throw new Error('Failed to reset password');
    return await res.json();
  } catch (err) {
    if (isDemoError(err, token)) {
      const list = getDemoAdminRestaurants();
      const rest = list.find((r) => r.id === restaurantId);
      recordDemoAuditLog('RESET_OWNER_PASSWORD', 'USER', rest?.owner?.id || restaurantId, {
        restaurant: rest?.name,
        ownerPhone: rest?.owner?.phone,
      });
      return { success: true, message: 'Owner password has been reset successfully' };
    }
    throw err;
  }
}

export async function updateAdminOwnerCredentials(
  token: string,
  restaurantId: string,
  data: {
    newLoginId?: string;
    newPassword?: string;
    ownerName?: string;
  }
): Promise<{ success: boolean; message: string; owner?: any }> {
  try {
    const res = await fetch(`/api/admin/restaurants/${restaurantId}/credentials`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update credentials');
    }
    return await res.json();
  } catch (err) {
    if (isDemoError(err, token)) {
      const list = getDemoAdminRestaurants();
      const rest = list.find((r) => r.id === restaurantId);
      if (rest) {
        if (!rest.owner) {
          rest.owner = { id: `owner_${restaurantId}`, name: data.ownerName || `${rest.name} Owner`, phone: data.newLoginId || rest.phone };
        }
        if (data.newLoginId) rest.owner.phone = data.newLoginId;
        if (data.ownerName) rest.owner.name = data.ownerName;
        if (data.newPassword) rest.owner.password = data.newPassword;
        if (data.newPassword) {
          if (!rest.settings) rest.settings = { taxPercent: 5, autoAccept: false, acceptingOrders: true, showPricesToCustomer: true };
          rest.settings.ownerPassword = data.newPassword;
        }
        saveDemoAdminRestaurants(list);
        recordDemoAuditLog('UPDATE_OWNER_CREDENTIALS', 'RESTAURANT', rest.id, {
          restaurant: rest.name,
          updatedLoginId: data.newLoginId,
        });
        return { success: true, message: 'Credentials updated successfully', owner: rest.owner };
      }
    }
    throw err;
  }
}

export async function createAdminRestaurantWizard(
  token: string,
  data: {
    name: string;
    slug: string;
    phone: string;
    taxPercent: number;
    ownerName: string;
    ownerPhone: string;
    ownerPassword?: string;
    tableCount: number;
    tablePrefix?: string;
    capacityPerTable?: number;
  }
): Promise<AdminRestaurant> {
  const newRestId = `rest-${Date.now()}`;
  const defaultPw = data.ownerPassword || 'Owner@123456';
  
  let newRest: AdminRestaurant = {
    id: newRestId,
    name: data.name,
    slug: data.slug,
    phone: data.phone,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    tableCount: Number(data.tableCount) || 10,
    totalOrders: 0,
    ordersToday: 0,
    openSessions: 0,
    lastActivityAt: new Date().toISOString(),
    estimatedRevenue: 0,
    owner: {
      id: `usr-${Date.now()}`,
      name: data.ownerName,
      phone: data.ownerPhone,
      password: defaultPw,
    },
    settings: {
      taxPercent: Number(data.taxPercent) || 5,
      autoAccept: false,
      acceptingOrders: true,
      showPricesToCustomer: true,
      ownerPassword: defaultPw,
    },
  };

  // Try API creation on server
  try {
    const res = await fetch('/api/admin/restaurants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      const restJson = await res.json();
      if (restJson.data) {
        newRest = {
          ...newRest,
          ...restJson.data,
          owner: restJson.data.owner || newRest.owner,
          settings: restJson.data.settings || newRest.settings,
        };
      }
    }
  } catch (e) {
    console.warn('Server restaurant creation fallback to local store:', e);
  }

  // Always persist to local admin restaurants list
  const list = getDemoAdminRestaurants();
  const existingIdx = list.findIndex((r) => r.slug === newRest.slug || r.id === newRest.id);
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...newRest };
  } else {
    list.unshift(newRest);
  }
  saveDemoAdminRestaurants(list);

  // Initialize clean slate (ZERO dummy data, 100% blank tables, 0 orders) for this new restaurant
  if (typeof window !== 'undefined') {
    try {
      const count = Number(data.tableCount) || 10;
      const prefix = data.tablePrefix || 'Table ';
      const initialBlankTables = Array.from({ length: count }, (_, i) => ({
        id: `tbl_${newRest.slug}_${i + 1}`,
        tableNumber: `${prefix}${i + 1}`,
        capacity: Number(data.capacityPerTable) || 4,
        isActive: true,
        qrToken: `${newRest.slug}-table-${i + 1}`,
      }));

      const initialBlankLive = initialBlankTables.map((t) => ({
        id: t.id,
        tableNumber: t.tableNumber,
        capacity: t.capacity,
        isActive: true,
        isOccupied: false,
        session: null,
        orders: [],
        estimatedTotal: 0,
      }));

      // Scoped store keys for this fresh restaurant
      localStorage.setItem(`directdish_demo_manage_tables_${newRest.slug}`, JSON.stringify(initialBlankTables));
      localStorage.setItem(`directdish_demo_manage_tables_${newRest.id}`, JSON.stringify(initialBlankTables));
      localStorage.setItem(`directdish_demo_live_tables_${newRest.slug}`, JSON.stringify(initialBlankLive));
      localStorage.setItem(`directdish_demo_live_tables_${newRest.id}`, JSON.stringify(initialBlankLive));
      localStorage.setItem(`directdish_demo_staff_orders_${newRest.slug}`, JSON.stringify([]));
      localStorage.setItem(`directdish_demo_staff_orders_${newRest.id}`, JSON.stringify([]));
    } catch {}
  }

  recordDemoAuditLog('ONBOARD_RESTAURANT_WIZARD', 'RESTAURANT', newRest.id, {
    name: data.name,
    slug: data.slug,
    tables: data.tableCount,
    owner: data.ownerName,
  });

  return newRest;
}

export async function fetchAdminAuditLogs(token: string): Promise<AdminAuditLog[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Failed to fetch audit logs');
    const json = await res.json();
    return json.data;
  } catch (err) {
    if (isDemoError(err, token)) return getDemoAdminAuditLogs();
    throw err;
  }
}

export async function impersonateAdminRestaurant(restaurantId: string): Promise<{ success: boolean; data: any }> {
  try {
    const res = await fetch('/api/admin/impersonate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restaurantId }),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (e) {
    console.warn('Server impersonate failed, falling back to local store:', e);
  }

  // Graceful local fallback
  const list = getDemoAdminRestaurants();
  const rest = list.find((r) => r.id === restaurantId || r.slug === restaurantId);
  if (rest) {
    recordDemoAuditLog('IMPERSONATE_RESTAURANT', 'RESTAURANT', rest.id, {
      restaurantName: rest.name,
    });
    return {
      success: true,
      data: {
        token: `impersonated_${rest.id}_${Date.now()}`,
        user: {
          id: rest.owner?.id || `owner_${rest.id}`,
          name: `${rest.name} (Admin Mode)`,
          phone: rest.owner?.phone || rest.phone,
          role: 'OWNER',
          restaurantId: rest.id,
          restaurantName: rest.name,
          restaurantSlug: rest.slug || rest.id,
        },
      },
    };
  }

  throw new Error('Restaurant not found');
}

