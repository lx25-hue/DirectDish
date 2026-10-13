import { NextRequest, NextResponse } from 'next/server';
import { dbGetTables, dbGetOrders, dbResolveRestaurantId } from '@/lib/supabase-db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const restaurantId =
      req.nextUrl.searchParams.get('restaurantId') || req.headers.get('x-restaurant-id');
    const restaurantSlug =
      req.nextUrl.searchParams.get('slug') || req.headers.get('x-restaurant-slug');

    const targetId = await dbResolveRestaurantId(restaurantId, restaurantSlug);

    const [tables, allOrders] = await Promise.all([
      dbGetTables(targetId),
      dbGetOrders(targetId),
    ]);

    // Active orders are those in-flight (NEW, ACCEPTED, PREPARING, READY, SERVED) and not yet marked paid
    const activeOrdersByTable = new Map<string, any[]>();
    for (const order of allOrders) {
      if (['REJECTED', 'CANCELLED'].includes(order.status)) continue;
      const parsedItems = order.items || {};
      const isPaid = parsedItems.isPaid === true || parsedItems.paid === true;
      if (isPaid) continue; // Paid orders do not keep the table occupied

      const list = activeOrdersByTable.get(order.table_id) || [];
      list.push(order);
      activeOrdersByTable.set(order.table_id, list);
    }

    const liveTables = tables.map((t) => {
      const ordersForTable = activeOrdersByTable.get(t.id) || [];
      const hasActive = ordersForTable.length > 0;

      if (!hasActive) {
        return {
          id: t.id,
          tableNumber: t.table_number,
          capacity: t.capacity,
          isActive: t.is_active,
          isOccupied: false,
          session: null,
          orders: [],
          estimatedTotal: 0,
        };
      }

      // Sort chronological
      ordersForTable.sort(
        (a, b) =>
          new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );

      const oldest = ordersForTable[ordersForTable.length - 1];
      const newest = ordersForTable[0];
      const totalAmount = ordersForTable.reduce((sum, o) => sum + (o.total_amount || 0), 0);

      const mappedOrders = ordersForTable.map((o) => {
        const parsed = o.items || {};
        const itemsArr = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.itemList)
          ? parsed.itemList
          : [];

        const customerName =
          parsed.customerName ||
          (itemsArr[0]?.customerName) ||
          null;

        const customerPhone =
          parsed.customerPhone ||
          (itemsArr[0]?.customerPhone) ||
          null;

        return {
          id: o.id,
          orderNo: o.order_no,
          status: o.status,
          total: o.total_amount,
          itemsCount: itemsArr.reduce((s: number, it: any) => s + (it.quantity || 1), 0) || 1,
          customerName,
          customerPhone,
          isPaid: false,
        };
      });

      return {
        id: t.id,
        tableNumber: t.table_number,
        capacity: t.capacity,
        isActive: t.is_active,
        isOccupied: true,
        session: {
          id: `sess_${t.id}`,
          openedAt: oldest.created_at || new Date().toISOString(),
          lastOrderAt: newest.created_at || new Date().toISOString(),
          ordersCount: mappedOrders.length,
        },
        orders: mappedOrders,
        estimatedTotal: totalAmount,
      };
    });

    return NextResponse.json(
      { success: true, data: liveTables },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message, data: [] },
      { status: 500 }
    );
  }
}
