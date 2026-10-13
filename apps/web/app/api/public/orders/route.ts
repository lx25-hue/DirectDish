import { NextRequest, NextResponse } from 'next/server';
import {
  dbResolveRestaurantId,
  dbGetRestaurantById,
  dbGetMenuItems,
  dbResolveTableId,
  dbCreateOrder,
  dbSetTableOccupied,
} from '@/lib/supabase-db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function parseTableNumber(token?: string | null): { tableNumber: string; numeric: number } {
  if (!token) return { tableNumber: 'Table 1', numeric: 1 };
  const clean = decodeURIComponent(token).trim();
  const match = clean.match(/table[-_]?(\d+)/i) || clean.match(/t[-_]?(\d+)/i) || clean.match(/(\d+)/);
  if (match && match[1]) {
    const num = parseInt(match[1], 10);
    return { tableNumber: `Table ${num}`, numeric: num };
  }
  return { tableNumber: 'Table 1', numeric: 1 };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { slug, tableToken, customerName, customerPhone, customerNote, items } = body;

    if (!slug) {
      return NextResponse.json({ status: 'error', message: 'Restaurant slug is required' }, { status: 400 });
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ status: 'error', message: 'Cart cannot be empty' }, { status: 400 });
    }

    const { tableNumber } = parseTableNumber(tableToken);

    // 1. Resolve restaurant from Supabase
    const restaurantId = await dbResolveRestaurantId(slug);
    const rest = await dbGetRestaurantById(restaurantId);
    const taxPercent = rest?.settings?.taxPercent !== undefined ? Number(rest.settings.taxPercent) : 5;

    // 2. Resolve or create table in Supabase
    const tableId = await dbResolveTableId(restaurantId, tableToken, tableNumber);
    if (tableId && !tableId.startsWith('tbl_fallback')) {
      await dbSetTableOccupied(tableId, true);
    }

    // 3. Resolve item names and accurate prices from Supabase
    const menuItems = await dbGetMenuItems(restaurantId);
    let subtotal = 0;
    const orderItems: any[] = [];

    for (const it of items) {
      const found =
        menuItems.find((m) => m.id === it.menuItemId) ||
        (it.name ? menuItems.find((m) => m.name.toLowerCase() === it.name.toLowerCase()) : null);

      const name = found ? found.name : it.name || 'Dish';
      const price = found ? found.price : Number(it.price) || 0;
      const qty = Number(it.qty) || 1;
      subtotal += price * qty;
      orderItems.push({
        menuItemId: found?.id || it.menuItemId,
        name,
        price,
        quantity: qty,
        notes: it.note || null,
        customerName: customerName || null,
        customerPhone: customerPhone || null,
      });
    }

    const tax = Math.round(subtotal * (taxPercent / 100));
    const total = subtotal + tax;
    // 4-digit unique order code (1000 - 9999)
    const orderNo = Math.floor(1000 + Math.random() * 9000);
    const accessToken = `tok_${Math.random().toString(36).substring(2)}`;

    // 4. Save to Supabase
    let createdOrder: any = null;
    if (restaurantId && tableId) {
      createdOrder = await dbCreateOrder({
        restaurantId,
        tableId,
        orderNo,
        status: 'NEW',
        items: {
          customerName: customerName || null,
          customerPhone: customerPhone || null,
          tableNumber,
          itemList: orderItems,
        },
        totalAmount: total,
        customerNote: customerNote
          ? `${customerName ? customerName + ' (' + customerPhone + '): ' : ''}${customerNote}`
          : customerName
          ? `${customerName} (${customerPhone || ''})`
          : null,
      });
    }

    const finalOrderId = createdOrder ? createdOrder.id : `ord_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`;
    const finalOrderNo = createdOrder ? createdOrder.order_no : orderNo;

    return NextResponse.json(
      {
        status: 'success',
        data: {
          orderId: finalOrderId,
          orderNo: finalOrderNo,
          accessToken,
          subtotal,
          tax,
          total,
          status: 'NEW',
          customerName: customerName || null,
          customerPhone: customerPhone || null,
          tableNumber,
          items: orderItems,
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
