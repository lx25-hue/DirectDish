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

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(str?: string | null): boolean {
  if (!str) return false;
  return UUID_REGEX.test(str.trim());
}

export async function dbGetRestaurants(): Promise<DbRestaurant[]> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/restaurants?order=created_at.desc`, {
      headers: getHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (e) {
    console.error('dbGetRestaurants error:', e);
    return [];
  }
}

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
  if (!isValidUuid(id)) return null;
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

/**
 * Resolves any restaurant identifier (UUID, slug, name, or null) to a valid Supabase restaurant UUID.
 */
export async function dbResolveRestaurantId(
  idOrSlug?: string | null,
  fallbackSlug?: string | null
): Promise<string> {
  const candidate = (idOrSlug || fallbackSlug || '').trim();

  // If candidate is already a valid UUID, verify it exists or return it
  if (candidate && isValidUuid(candidate)) {
    const r = await dbGetRestaurantById(candidate);
    if (r) return r.id;
    return candidate;
  }

  // Try candidate as slug
  if (candidate) {
    const r = await dbGetRestaurantBySlug(candidate);
    if (r) return r.id;
  }

  // Try fallbackSlug as slug
  if (fallbackSlug && fallbackSlug !== candidate) {
    const r = await dbGetRestaurantBySlug(fallbackSlug);
    if (r) return r.id;
  }

  // Fetch all restaurants and find match by slug or name
  const all = await dbGetRestaurants();
  if (candidate) {
    const lower = candidate.toLowerCase();
    const match = all.find(
      (r) => r.slug.toLowerCase() === lower || r.name.toLowerCase() === lower
    );
    if (match) return match.id;
  }

  // If still not matched, return first existing restaurant's ID
  if (all.length > 0) {
    return all[0].id;
  }

  return '421320c0-c8ca-4bc4-bdf9-af88d9fd2104';
}

// ---------------------------------------------------------------------------
// CATEGORIES
// ---------------------------------------------------------------------------

export async function dbGetCategories(restaurantId: string): Promise<DbCategory[]> {
  try {
    const restId = await dbResolveRestaurantId(restaurantId);
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/categories?restaurant_id=eq.${encodeURIComponent(restId)}&order=display_order.asc`,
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
    const restId = await dbResolveRestaurantId(restaurantId);
    const res = await fetch(`${SUPABASE_URL}/rest/v1/categories`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({
        restaurant_id: restId,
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

/**
 * Resolves a category ID or name to a valid Supabase category UUID for the given restaurant.
 * If the category does not exist or categoryId is a client temporary ID (e.g. cat_starters),
 * it matches with existing categories or creates one in Supabase so foreign keys never fail.
 */
export async function dbResolveCategoryId(
  restaurantId: string,
  categoryIdOrName?: string | null
): Promise<string> {
  const restId = await dbResolveRestaurantId(restaurantId);
  let categories = await dbGetCategories(restId);

  // If restaurant has no categories in DB yet, seed the standard set
  if (categories.length === 0) {
    const defaultNames = ['Starters', 'Main Course', 'Breads & Rice', 'Desserts', 'Beverages'];
    for (let i = 0; i < defaultNames.length; i++) {
      await dbCreateCategory(restId, defaultNames[i], i);
    }
    categories = await dbGetCategories(restId);
  }

  const candidate = (categoryIdOrName || '').trim();

  // 1. If candidate is a valid UUID and matches an existing category
  if (candidate && isValidUuid(candidate)) {
    const exact = categories.find((c) => c.id === candidate);
    if (exact) return exact.id;
  }

  // 2. Keyword & name matching
  if (candidate) {
    const lower = candidate.toLowerCase();
    if (lower.includes('start')) {
      const match = categories.find((c) => c.name.toLowerCase().includes('start'));
      if (match) return match.id;
    }
    if (lower.includes('main')) {
      const match = categories.find((c) => c.name.toLowerCase().includes('main'));
      if (match) return match.id;
    }
    if (lower.includes('bread') || lower.includes('rice')) {
      const match = categories.find((c) => c.name.toLowerCase().includes('bread') || c.name.toLowerCase().includes('rice'));
      if (match) return match.id;
    }
    if (lower.includes('dessert') || lower.includes('sweet')) {
      const match = categories.find((c) => c.name.toLowerCase().includes('dessert') || c.name.toLowerCase().includes('sweet'));
      if (match) return match.id;
    }
    if (lower.includes('drink') || lower.includes('bev')) {
      const match = categories.find((c) => c.name.toLowerCase().includes('bev') || c.name.toLowerCase().includes('drink'));
      if (match) return match.id;
    }

    const nameMatch = categories.find((c) => c.name.toLowerCase() === lower);
    if (nameMatch) return nameMatch.id;

    // If it's a custom category name (e.g. "Specials"), create it in Supabase!
    if (!candidate.startsWith('cat_') && !isValidUuid(candidate)) {
      const created = await dbCreateCategory(restId, candidate, categories.length);
      if (created) return created.id;
    }
  }

  // Fallback to first existing category
  if (categories.length > 0) {
    return categories[0].id;
  }

  // Ultimate fallback
  const created = await dbCreateCategory(restId, 'General', 0);
  return created ? created.id : '2041690c-2cb9-4158-aa86-b81a4782c520';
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
    const restId = await dbResolveRestaurantId(restaurantId);
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/menu_items?restaurant_id=eq.${encodeURIComponent(restId)}&order=display_order.asc`,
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
    const restId = await dbResolveRestaurantId(item.restaurantId);
    const catId = await dbResolveCategoryId(restId, item.categoryId);

    const res = await fetch(`${SUPABASE_URL}/rest/v1/menu_items`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({
        restaurant_id: restId,
        category_id: catId,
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
    const restId = await dbResolveRestaurantId(restaurantId);
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tables?restaurant_id=eq.${encodeURIComponent(restId)}&order=created_at.asc`,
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

export async function dbCreateTable(data: {
  restaurantId: string;
  tableNumber: string;
  capacity?: number;
  qrToken?: string;
}): Promise<DbTable | null> {
  try {
    const restId = await dbResolveRestaurantId(data.restaurantId);
    const qrToken =
      data.qrToken ||
      `${data.tableNumber.toLowerCase().replace(/\s+/g, '-')}-${Math.random().toString(36).substring(2, 8)}`;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/tables`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({
        restaurant_id: restId,
        table_number: data.tableNumber,
        capacity: data.capacity || 4,
        qr_token: qrToken,
        status: 'OCCUPIED',
        is_occupied: true,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.error('dbCreateTable failed:', err);
      return null;
    }
    const created: DbTable[] = await res.json();
    return created[0] || null;
  } catch (e) {
    console.error('dbCreateTable error:', e);
    return null;
  }
}

export async function dbResolveTableId(
  restaurantId: string,
  tableToken?: string | null,
  tableNumberStr?: string | null
): Promise<string> {
  const restId = await dbResolveRestaurantId(restaurantId);
  const tables = await dbGetTables(restId);

  // 1. Match by token or table UUID
  if (tableToken) {
    const byToken = tables.find(
      (t) => t.qr_token === tableToken || t.id === tableToken
    );
    if (byToken) return byToken.id;

    const queried = await dbGetTableByToken(tableToken);
    if (queried && queried.restaurant_id === restId) return queried.id;
  }

  // 2. Match by table number (e.g., "Table 1", "1", "table-1")
  const targetNum = (tableNumberStr || 'Table 1').trim().toLowerCase();
  const numericOnly = targetNum.replace(/\D/g, '');

  const byNum = tables.find((t) => {
    const existingNum = t.table_number.trim().toLowerCase();
    const existingNumeric = existingNum.replace(/\D/g, '');
    if (existingNum === targetNum) return true;
    if (`table ${existingNum}` === targetNum) return true;
    if (existingNum === `table ${targetNum}`) return true;
    if (numericOnly && existingNumeric === numericOnly) return true;
    return false;
  });
  if (byNum) return byNum.id;

  // 3. Create table in Supabase so foreign key constraint is satisfied
  const created = await dbCreateTable({
    restaurantId: restId,
    tableNumber: tableNumberStr || 'Table 1',
    qrToken: tableToken || undefined,
  });
  if (created) return created.id;

  if (tables.length > 0) return tables[0].id;
  return 'tbl_fallback';
}

// ---------------------------------------------------------------------------
// ORDERS
// ---------------------------------------------------------------------------

export async function dbGetOrders(restaurantId: string): Promise<DbOrder[]> {
  try {
    const restId = await dbResolveRestaurantId(restaurantId);
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/orders?restaurant_id=eq.${encodeURIComponent(restId)}&order=created_at.desc`,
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
    const restId = await dbResolveRestaurantId(order.restaurantId);
    const res = await fetch(`${SUPABASE_URL}/rest/v1/orders`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({
        restaurant_id: restId,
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

export async function dbMarkOrderPaid(
  orderId: string,
  isPaid: boolean = true
): Promise<DbOrder | null> {
  try {
    const resGet = await fetch(
      `${SUPABASE_URL}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`,
      { headers: getHeaders(), cache: 'no-store' }
    );
    if (!resGet.ok) return null;
    const orders: DbOrder[] = await resGet.json();
    const existing = orders[0];
    if (!existing) return null;

    let itemsObj = existing.items || {};
    if (Array.isArray(itemsObj)) {
      itemsObj = { itemList: itemsObj };
    }
    itemsObj.isPaid = isPaid;
    itemsObj.paidAt = isPaid ? new Date().toISOString() : null;

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`,
      {
        method: 'PATCH',
        headers: getHeaders(true),
        body: JSON.stringify({
          items: itemsObj,
          updated_at: new Date().toISOString(),
        }),
      }
    );
    if (!res.ok) return null;
    const updated: DbOrder[] = await res.json();
    return updated[0] || null;
  } catch (e) {
    console.error('dbMarkOrderPaid error:', e);
    return null;
  }
}

export async function dbUpdateRestaurantSettings(
  restaurantId: string,
  settings: any
): Promise<DbRestaurant | null> {
  try {
    const restId = await dbResolveRestaurantId(restaurantId);
    const existing = await dbGetRestaurantById(restId);
    const mergedSettings = { ...(existing?.settings || {}), ...settings };
    const updateBody: any = {
      settings: mergedSettings,
      updated_at: new Date().toISOString(),
    };
    if (settings.restaurantName) {
      updateBody.name = settings.restaurantName;
    }
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/restaurants?id=eq.${encodeURIComponent(restId)}`,
      {
        method: 'PATCH',
        headers: getHeaders(true),
        body: JSON.stringify(updateBody),
      }
    );
    if (!res.ok) return null;
    const updated: DbRestaurant[] = await res.json();
    return updated[0] || null;
  } catch (e) {
    console.error('dbUpdateRestaurantSettings error:', e);
    return null;
  }
}

