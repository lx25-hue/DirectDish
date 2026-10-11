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
  } | null;
  settings?: {
    taxPercent: number;
    autoAccept: boolean;
    acceptingOrders: boolean;
    showPricesToCustomer: boolean;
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
      phone: '+91 98765 43210',
      isActive: true,
      createdAt: new Date(Date.now() - 35 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 60000).toISOString(),
      tableCount: 16,
      totalOrders: 542,
      ordersToday: 28,
      openSessions: 5,
      lastActivityAt: new Date(Date.now() - 4 * 60000).toISOString(),
      estimatedRevenue: 48500000,
      owner: { id: 'usr-1', name: 'Roberto Owner', phone: '9999999999' },
      settings: { taxPercent: 5, autoAccept: false, acceptingOrders: true, showPricesToCustomer: true },
    },
    {
      id: 'rest-2',
      name: 'The Golden Wok',
      slug: 'golden-wok',
      phone: '+91 98765 43211',
      isActive: true,
      createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 15 * 60000).toISOString(),
      tableCount: 12,
      totalOrders: 310,
      ordersToday: 18,
      openSessions: 3,
      lastActivityAt: new Date(Date.now() - 12 * 60000).toISOString(),
      estimatedRevenue: 28400000,
      owner: { id: 'usr-2', name: 'Li Wei', phone: '9876543211' },
      settings: { taxPercent: 5, autoAccept: true, acceptingOrders: true, showPricesToCustomer: true },
    },
    {
      id: 'rest-3',
      name: 'Bluefin Sushi Lounge',
      slug: 'bluefin-sushi',
      phone: '+91 98765 43212',
      isActive: false,
      createdAt: new Date(Date.now() - 60 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      tableCount: 8,
      totalOrders: 85,
      ordersToday: 0,
      openSessions: 0,
      lastActivityAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      estimatedRevenue: 9800000,
      owner: { id: 'usr-3', name: 'Kenji Sato', phone: '9876543212' },
      settings: { taxPercent: 5, autoAccept: false, acceptingOrders: false, showPricesToCustomer: true },
    },
    {
      id: 'rest-4',
      name: 'Dhaba Express',
      slug: 'dhaba-express',
      phone: '+91 98765 43213',
      isActive: true,
      createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 30 * 60000).toISOString(),
      tableCount: 14,
      totalOrders: 195,
      ordersToday: 22,
      openSessions: 4,
      lastActivityAt: new Date(Date.now() - 8 * 60000).toISOString(),
      estimatedRevenue: 16500000,
      owner: { id: 'usr-4', name: 'Harpreet Singh', phone: '9876543213' },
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

function isDemoError(err: unknown, token: string) {
  return (
    token?.startsWith('demo_') ||
    String(err).includes('fetch') ||
    String(err).includes('database') ||
    String(err).includes('Failed to fetch')
  );
}

export async function fetchAdminRestaurants(token: string): Promise<AdminRestaurant[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/restaurants`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('API request failed');
    const json = await res.json();
    return json.data || json;
  } catch (err) {
    if (isDemoError(err, token)) return getDemoAdminRestaurants();
    throw err;
  }
}

export async function toggleAdminRestaurantStatus(
  token: string,
  id: string,
  isActive: boolean
): Promise<AdminRestaurant> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/restaurants/${id}/toggle-status`, {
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
    const res = await fetch(`${API_BASE_URL}/admin/restaurants/${restaurantId}/reset-owner-password`, {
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
  try {
    // 1. Create Restaurant
    const restRes = await fetch(`${API_BASE_URL}/admin/restaurants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: data.name,
        slug: data.slug,
        phone: data.phone,
        taxPercent: data.taxPercent,
      }),
    });
    if (!restRes.ok) throw new Error('Failed to create restaurant');
    const restJson = await restRes.json();
    const rest = restJson.data;

    // 2. Create Owner
    if (data.ownerName && data.ownerPhone) {
      await fetch(`${API_BASE_URL}/admin/restaurants/${rest.id}/owner`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: data.ownerName,
          phone: data.ownerPhone,
          password: data.ownerPassword || 'password123',
        }),
      });
    }

    // 3. Bulk Create Tables
    if (data.tableCount > 0) {
      await fetch(`${API_BASE_URL}/admin/restaurants/${rest.id}/tables/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          count: data.tableCount,
          prefix: data.tablePrefix || 'Table ',
          capacity: data.capacityPerTable || 4,
        }),
      });
    }

    return rest;
  } catch (err) {
    if (isDemoError(err, token)) {
      const list = getDemoAdminRestaurants();
      const newRest: AdminRestaurant = {
        id: `rest-${Date.now()}`,
        name: data.name,
        slug: data.slug,
        phone: data.phone,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tableCount: data.tableCount,
        totalOrders: 0,
        ordersToday: 0,
        openSessions: 0,
        lastActivityAt: new Date().toISOString(),
        estimatedRevenue: 0,
        owner: {
          id: `usr-${Date.now()}`,
          name: data.ownerName,
          phone: data.ownerPhone,
        },
        settings: {
          taxPercent: data.taxPercent,
          autoAccept: false,
          acceptingOrders: true,
          showPricesToCustomer: true,
        },
      };

      list.unshift(newRest);
      saveDemoAdminRestaurants(list);

      recordDemoAuditLog('ONBOARD_RESTAURANT_WIZARD', 'RESTAURANT', newRest.id, {
        name: data.name,
        slug: data.slug,
        tables: data.tableCount,
        owner: data.ownerName,
      });

      return newRest;
    }
    throw err;
  }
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
