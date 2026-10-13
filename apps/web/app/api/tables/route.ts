import { NextRequest, NextResponse } from 'next/server';
import { dbGetTables, dbGetRestaurantBySlug } from '@/lib/supabase-db';

export async function GET(req: NextRequest) {
  try {
    const restaurantId = req.nextUrl.searchParams.get('restaurantId') || req.headers.get('x-restaurant-id');
    const restaurantSlug = req.nextUrl.searchParams.get('slug') || req.headers.get('x-restaurant-slug');

    let targetId = restaurantId;
    if (!targetId && restaurantSlug) {
      const rest = await dbGetRestaurantBySlug(restaurantSlug);
      if (rest) targetId = rest.id;
    }
    if (!targetId) {
      targetId = '421320c0-c8ca-4bc4-bdf9-af88d9fd2104';
    }

    const tables = await dbGetTables(targetId);
    const mapped = tables.map((t) => ({
      id: t.id,
      tableNumber: t.table_number,
      capacity: t.capacity,
      isActive: t.is_active,
      isOccupied: t.is_occupied,
      qrToken: t.qr_token,
    }));

    return NextResponse.json({ success: true, data: mapped });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message, data: [] }, { status: 500 });
  }
}
