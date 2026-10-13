import { NextRequest, NextResponse } from 'next/server';
import { dbUpdateOrderStatus, dbSetTableOccupied, dbGetTables } from '@/lib/supabase-db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await req.json();
    const { status, reason, isPaid, clearTable } = body;

    let updated = await dbUpdateOrderStatus(id, status, reason);

    if (isPaid !== undefined) {
      const paidRes = await dbMarkOrderPaid(id, !!isPaid);
      if (paidRes) updated = paidRes;
    }

    // If order was rejected, cancelled, marked paid with clearTable, or cleared, release table if applicable
    if (updated && (['REJECTED', 'CANCELLED'].includes(status) || clearTable || isPaid) && updated.table_id) {
      await dbSetTableOccupied(updated.table_id, false);
    }

    if (updated) {
      const parsedItems = updated.items || {};
      const itemList = Array.isArray(parsedItems)
        ? parsedItems
        : Array.isArray(parsedItems.itemList)
        ? parsedItems.itemList
        : [];

      const tables = updated.restaurant_id ? await dbGetTables(updated.restaurant_id) : [];
      const tbl = tables.find((t) => t.id === updated.table_id);
      const tableNumber = tbl?.table_number || parsedItems.tableNumber || 'Table 1';

      return NextResponse.json(
        {
          success: true,
          data: {
            id: updated.id,
            restaurantId: updated.restaurant_id,
            tableId: updated.table_id,
            sessionId: `sess_${updated.table_id}`,
            orderNo: updated.order_no,
            status: updated.status,
            subtotal: updated.total_amount,
            tax: 0,
            total: updated.total_amount,
            customerName: parsedItems.customerName || itemList[0]?.customerName || null,
            customerPhone: parsedItems.customerPhone || itemList[0]?.customerPhone || null,
            customerNote: updated.customer_note || null,
            rejectReason: updated.status === 'REJECTED' ? updated.customer_note || null : null,
            isPaid: parsedItems.isPaid === true || parsedItems.paid === true,
            paidAt: parsedItems.paidAt || null,
            createdAt: updated.created_at || new Date().toISOString(),
            updatedAt: updated.updated_at || new Date().toISOString(),
            table: {
              id: updated.table_id,
              tableNumber,
            },
            items: itemList.map((it: any, idx: number) => ({
              id: `item_${updated.id}_${idx}`,
              orderId: updated.id,
              menuItemId: it.menuItemId || `it_${idx}`,
              name: it.name || 'Dish',
              price: it.price || 0,
              quantity: it.quantity || 1,
              notes: it.notes || null,
            })),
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
    }

    // Fallback if demo or local order
    return NextResponse.json(
      {
        success: true,
        data: {
          id,
          orderNo: 999,
          status,
          customerNote: reason || null,
          rejectReason: reason || null,
          updatedAt: new Date().toISOString(),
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
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
