import { NextRequest, NextResponse } from 'next/server';
import { dbGetOrders, dbGetTables, dbResolveRestaurantId } from '@/lib/supabase-db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const restaurantId = req.nextUrl.searchParams.get('restaurantId') || req.headers.get('x-restaurant-id');
    const restaurantSlug = req.nextUrl.searchParams.get('slug') || req.headers.get('x-restaurant-slug');

    const targetId = await dbResolveRestaurantId(restaurantId, restaurantSlug);

    const [orders, tables] = await Promise.all([
      dbGetOrders(targetId),
      dbGetTables(targetId),
    ]);

    const tableMap = new Map<string, string>();
    for (const t of tables) {
      tableMap.set(t.id, t.table_number);
    }

    const formatted = orders.map((o) => {
      const parsedItems = o.items || {};
      const itemList = Array.isArray(parsedItems)
        ? parsedItems
        : Array.isArray(parsedItems.itemList)
        ? parsedItems.itemList
        : [];

      const customerName =
        parsedItems.customerName ||
        (itemList[0]?.customerName) ||
        null;

      const customerPhone =
        parsedItems.customerPhone ||
        (itemList[0]?.customerPhone) ||
        null;

      const tableNumber =
        tableMap.get(o.table_id) ||
        parsedItems.tableNumber ||
        'Table 1';

      const isPaid = parsedItems.isPaid === true || parsedItems.paid === true;
      const paidAt = parsedItems.paidAt || null;

      return {
        id: o.id,
        restaurantId: o.restaurant_id,
        tableId: o.table_id,
        sessionId: `sess_${o.table_id}`,
        orderNo: o.order_no,
        status: o.status,
        subtotal: o.total_amount,
        tax: 0,
        total: o.total_amount,
        customerName,
        customerPhone,
        customerNote: o.customer_note || null,
        isPaid,
        paidAt,
        createdAt: o.created_at || new Date().toISOString(),
        updatedAt: o.updated_at || o.created_at || new Date().toISOString(),
        table: {
          id: o.table_id,
          tableNumber,
        },
        items: itemList.map((it: any, idx: number) => ({
          id: `item_${o.id}_${idx}`,
          orderId: o.id,
          menuItemId: it.menuItemId || `it_${idx}`,
          name: it.name || 'Dish',
          price: it.price || 0,
          quantity: it.quantity || 1,
          notes: it.notes || null,
        })),
      };
    });

    return NextResponse.json(
      { success: true, data: formatted },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message, data: [] }, { status: 500 });
  }
}
