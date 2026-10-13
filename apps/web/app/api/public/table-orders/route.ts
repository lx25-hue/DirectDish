import { NextRequest, NextResponse } from 'next/server';
import {
  dbGetRestaurantById,
  dbResolveRestaurantId,
  dbGetOrders,
  dbGetTables,
  dbGetTableByToken,
} from '@/lib/supabase-db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const slug = req.nextUrl.searchParams.get('slug');
    const token = req.nextUrl.searchParams.get('token');

    if (!slug) {
      return NextResponse.json({ status: 'error', message: 'Slug is required' }, { status: 400 });
    }

    const restId = await dbResolveRestaurantId(slug);
    const rest = await dbGetRestaurantById(restId);
    const restaurantName = rest?.name || slug;

    // Resolve table
    let tableNumber = 'Table 1';
    let targetTableId: string | null = null;

    if (token) {
      const table = await dbGetTableByToken(token);
      if (table) {
        targetTableId = table.id;
        tableNumber = table.table_number.toLowerCase().startsWith('table')
          ? table.table_number
          : `Table ${table.table_number}`;
      } else {
        const match = token.match(/table[-_]?(\d+)/i) || token.match(/t[-_]?(\d+)/i) || token.match(/(\d+)/);
        if (match && match[1]) {
          tableNumber = `Table ${match[1]}`;
        }
      }
    }

    // Fetch orders from Supabase
    const allOrders = await dbGetOrders(restId);
    const allTables = await dbGetTables(restId);
    const tableMap = new Map<string, string>();
    allTables.forEach((t) => tableMap.set(t.id, t.table_number));

    // Filter orders for this table
    const matchingOrders = allOrders.filter((o) => {
      if (targetTableId && o.table_id === targetTableId) return true;
      const tNum = tableMap.get(o.table_id) || (o.items && o.items.tableNumber);
      if (tNum && tNum.toLowerCase() === tableNumber.toLowerCase()) return true;
      const numOnlyTarget = tableNumber.replace(/\D/g, '');
      const numOnlyOrder = (tNum || '').replace(/\D/g, '');
      if (numOnlyTarget && numOnlyOrder && numOnlyTarget === numOnlyOrder) return true;
      return false;
    });

    const formattedOrders = matchingOrders.map((o) => {
      const parsedItems = o.items || {};
      const itemList = Array.isArray(parsedItems)
        ? parsedItems
        : Array.isArray(parsedItems.itemList)
        ? parsedItems.itemList
        : [];

      const taxRate = (rest?.settings?.taxPercent || 5) / 100;
      const total = o.total_amount;
      const subtotal = Math.round(total / (1 + taxRate));
      const tax = total - subtotal;

      return {
        id: o.id,
        orderNo: o.order_no,
        status: o.status,
        createdAt: o.created_at || new Date().toISOString(),
        updatedAt: o.updated_at || o.created_at || new Date().toISOString(),
        subtotal,
        tax,
        total,
        customerName: parsedItems.customerName || (itemList[0]?.customerName) || null,
        customerPhone: parsedItems.customerPhone || (itemList[0]?.customerPhone) || null,
        customerNote: o.customer_note || null,
        rejectReason: o.status === 'REJECTED' ? (o.customer_note || parsedItems.rejectReason || null) : null,
        items: itemList.map((it: any) => ({
          name: it.name || 'Dish',
          price: it.price || 0,
          quantity: it.quantity || 1,
          notes: it.notes || null,
        })),
      };
    });

    return NextResponse.json(
      {
        status: 'success',
        data: {
          restaurantName,
          tableNumber,
          session: {
            id: `sess_${targetTableId || slug}`,
            openedAt: formattedOrders.length > 0 ? formattedOrders[formattedOrders.length - 1].createdAt : new Date().toISOString(),
            lastOrderAt: formattedOrders.length > 0 ? formattedOrders[0].createdAt : new Date().toISOString(),
          },
          orders: formattedOrders,
          nextCursor: null,
        },
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
