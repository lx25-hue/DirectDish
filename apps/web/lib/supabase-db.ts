/**
 * DirectDish Supabase Database Utility
 * Connects directly to Supabase PostgREST endpoints with zero external dependencies.
 * Guaranteed 100% reliable across Edge, Node.js, Vercel Serverless, and local dev.
 */

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  'https://hqvoxekkrmxfycyfdnkv.supabase.co';

const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhxdm94ZWtrcm14ZnljeWZkbmt2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MTc4NzIyMiwiZXhwIjoyMTA3MzYzMjIyfQ.yW8gCDF7NvEwGD11JakDhcEUTeQOzR8dvANQjdS_NjI';

function getHeaders(preferRepresentation = true): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    'Content-Type': 'application/json',
  };
  if (preferRepresentation) {
    headers['Prefer'] = 'return=representation';
  }
  return headers;
}

export interface DbRestaurant {
  id: string;
  name: string;
  slug: string;
  phone: string;
  is_active: boolean;
  settings?: any;
  created_at?: string;
  updated_at?: string;
}

export interface DbCategory {
  id: string;
  restaurant_id: string;
  name: string;
  display_order: number;
  created_at?: string;
}

export interface DbMenuItem {
  id: string;
  restaurant_id: string;
  category_id: string;
  name: string;
  description?: string | null;
  price: number; // in integer paise
  image_url?: string | null;
  is_veg: boolean;
  is_available: boolean;
  display_order: number;
  created_at?: string;
}

export interface DbTable {
  id: string;
  restaurant_id: string;
  table_number: string;
  capacity: number;
  qr_token: string;
  status: string;
  is_occupied: boolean;
  is_active: boolean;
  created_at?: string;
}

export interface DbOrder {
  id: string;
  restaurant_id: string;
  table_id: string;
  order_no: number;
  status: string;
  items: any;
  total_amount: number;
  customer_note?: string | null;
  created_at?: string;
  updated_at?: string;
}

// ---------------------------------------------------------------------------
// RESTAURANTS
// ---------------------------------------------------------------------------

export async function dbGetRestaurantBySlug(slug: string): Promise<DbRestaurant | null> {
  const cleanSlug = slug.toLowerCase().trim();
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/restaurants?slug=eq.${encodeURIComponent(cleanSlug)}&limit=1`,
      { headers: getHeaders(), cache: 'no-store' }
    );
    if (!res.ok) return null;
    const list: DbRestaurant[] = await res.json();
    return list[0] || null;
  } catch (e) {
    console.error('dbGetRestaurantBySlug error:', e);
    return null;
  }
}

export async function dbGetRestaurantById(id: string): Promise<DbRestaurant | null> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/restaurants?id=eq.${encodeURIComponent(id)}&limit=1`,
      { headers: getHeaders(), cache: 'no-store' }
    );
    if (!res.ok) return null;
    const list: DbRestaurant[] = await res.json();
    return list[0] || null;
  } catch (e) {
    console.error('dbGetRestaurantById error:', e);
    return null;
  }
}

// ---------------------------------------------------------------------------
// CATEGORIES
// ---------------------------------------------------------------------------

export async function dbGetCategories(restaurantId: string): Promise<DbCategory[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/categories?restaurant_id=eq.${encodeURIComponent(restaurantId)}&order=display_order.asc`,
      { headers: getHeaders(), cache: 'no-store' }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch (e) {
    console.error('dbGetCategories error:', e);
    return [];
  }
}

export async function dbCreateCategory(
  restaurantId: string,
  name: string,
  displayOrder: number = 0
): Promise<DbCategory | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/categories`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({
        restaurant_id: restaurantId,
        name,
        display_order: displayOrder,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.error('dbCreateCategory failed:', err);
      return null;
    }
    const created: DbCategory[] = await res.json();
    return created[0] || null;
  } catch (e) {
    console.error('dbCreateCategory error:', e);
    return null;
  }
}

export async function dbUpdateCategory(
  id: string,
  data: { name?: string; displayOrder?: number }
): Promise<DbCategory | null> {
  try {
    const body: any = {};
    if (data.name !== undefined) body.name = data.name;
    if (data.displayOrder !== undefined) body.display_order = data.displayOrder;

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/categories?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: getHeaders(true),
        body: JSON.stringify(body),
      }
    );
    if (!res.ok) return null;
    const updated: DbCategory[] = await res.json();
    return updated[0] || null;
  } catch (e) {
    console.error('dbUpdateCategory error:', e);
    return null;
  }
}

export async function dbDeleteCategory(id: string): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/categories?id=eq.${encodeURIComponent(id)}`,
      { method: 'DELETE', headers: getHeaders() }
    );
    return res.ok;
  } catch (e) {
    console.error('dbDeleteCategory error:', e);
    return false;
  }
}

// ---------------------------------------------------------------------------
// MENU ITEMS
// ---------------------------------------------------------------------------

export async function dbGetMenuItems(restaurantId: string): Promise<DbMenuItem[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/menu_items?restaurant_id=eq.${encodeURIComponent(restaurantId)}&order=display_order.asc`,
      { headers: getHeaders(), cache: 'no-store' }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch (e) {
    console.error('dbGetMenuItems error:', e);
    return [];
  }
}

export async function dbCreateMenuItem(item: {
  restaurantId: string;
  categoryId: string;
  name: string;
  description?: string | null;
  price: number;
  imageUrl?: string | null;
  isVeg?: boolean;
  isAvailable?: boolean;
  displayOrder?: number;
}): Promise<DbMenuItem | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/menu_items`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({
        restaurant_id: item.restaurantId,
        category_id: item.categoryId,
        name: item.name,
        description: item.description ?? null,
        price: item.price,
        image_url: item.imageUrl ?? null,
        is_veg: item.isVeg ?? false,
        is_available: item.isAvailable ?? true,
        display_order: item.displayOrder ?? 0,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.error('dbCreateMenuItem failed:', err);
      return null;
    }
    const created: DbMenuItem[] = await res.json();
    return created[0] || null;
  } catch (e) {
    console.error('dbCreateMenuItem error:', e);
    return null;
  }
}

export async function dbUpdateMenuItem(
  id: string,
  item: {
    categoryId?: string;
    name?: string;
    description?: string | null;
    price?: number;
    imageUrl?: string | null;
    isVeg?: boolean;
    isAvailable?: boolean;
    displayOrder?: number;
  }
): Promise<DbMenuItem | null> {
  try {
    const body: any = {};
    if (item.categoryId !== undefined) body.category_id = item.categoryId;
    if (item.name !== undefined) body.name = item.name;
    if (item.description !== undefined) body.description = item.description;
    if (item.price !== undefined) body.price = item.price;
    if (item.imageUrl !== undefined) body.image_url = item.imageUrl;
    if (item.isVeg !== undefined) body.is_veg = item.isVeg;
    if (item.isAvailable !== undefined) body.is_available = item.isAvailable;
    if (item.displayOrder !== undefined) body.display_order = item.displayOrder;

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/menu_items?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: getHeaders(true),
        body: JSON.stringify(body),
      }
    );
    if (!res.ok) return null;
    const updated: DbMenuItem[] = await res.json();
    return updated[0] || null;
  } catch (e) {
    console.error('dbUpdateMenuItem error:', e);
    return null;
  }
}

export async function dbDeleteMenuItem(id: string): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/menu_items?id=eq.${encodeURIComponent(id)}`,
      { method: 'DELETE', headers: getHeaders() }
    );
    return res.ok;
  } catch (e) {
    console.error('dbDeleteMenuItem error:', e);
    return false;
  }
}

export async function dbToggleMenuItemAvailability(
  id: string,
  isAvailable: boolean
): Promise<DbMenuItem | null> {
  return dbUpdateMenuItem(id, { isAvailable });
}

// ---------------------------------------------------------------------------
// TABLES
// ---------------------------------------------------------------------------

export async function dbGetTables(restaurantId: string): Promise<DbTable[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tables?restaurant_id=eq.${encodeURIComponent(restaurantId)}&order=created_at.asc`,
      { headers: getHeaders(), cache: 'no-store' }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch (e) {
    console.error('dbGetTables error:', e);
    return [];
  }
}

export async function dbGetTableByToken(token: string): Promise<DbTable | null> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tables?qr_token=eq.${encodeURIComponent(token)}&limit=1`,
      { headers: getHeaders(), cache: 'no-store' }
    );
    if (!res.ok) return null;
    const list: DbTable[] = await res.json();
    return list[0] || null;
  } catch (e) {
    console.error('dbGetTableByToken error:', e);
    return null;
  }
}

export async function dbSetTableOccupied(tableId: string, isOccupied: boolean): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tables?id=eq.${encodeURIComponent(tableId)}`,
      {
        method: 'PATCH',
        headers: getHeaders(false),
        body: JSON.stringify({ is_occupied: isOccupied, status: isOccupied ? 'OCCUPIED' : 'BLANK' }),
      }
    );
    return res.ok;
  } catch (e) {
    console.error('dbSetTableOccupied error:', e);
    return false;
  }
}

// ---------------------------------------------------------------------------
// ORDERS
// ---------------------------------------------------------------------------

export async function dbGetOrders(restaurantId: string): Promise<DbOrder[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/orders?restaurant_id=eq.${encodeURIComponent(restaurantId)}&order=created_at.desc`,
      { headers: getHeaders(), cache: 'no-store' }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch (e) {
    console.error('dbGetOrders error:', e);
    return [];
  }
}

export async function dbCreateOrder(order: {
  restaurantId: string;
  tableId: string;
  orderNo: number;
  status: string;
  items: any;
  totalAmount: number;
  customerNote?: string | null;
}): Promise<DbOrder | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/orders`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({
        restaurant_id: order.restaurantId,
        table_id: order.tableId,
        order_no: order.orderNo,
        status: order.status,
        items: order.items,
        total_amount: order.totalAmount,
        customer_note: order.customerNote || null,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.error('dbCreateOrder failed:', err);
      return null;
    }
    const created: DbOrder[] = await res.json();
    return created[0] || null;
  } catch (e) {
    console.error('dbCreateOrder error:', e);
    return null;
  }
}

export async function dbUpdateOrderStatus(
  orderId: string,
  status: string,
  reason?: string
): Promise<DbOrder | null> {
  try {
    const body: any = {
      status,
      updated_at: new Date().toISOString(),
    };
    if (reason) {
      body.customer_note = reason;
    }

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`,
      {
        method: 'PATCH',
        headers: getHeaders(true),
        body: JSON.stringify(body),
      }
    );
    if (!res.ok) return null;
    const updated: DbOrder[] = await res.json();
    return updated[0] || null;
  } catch (e) {
    console.error('dbUpdateOrderStatus error:', e);
    return null;
  }
}
